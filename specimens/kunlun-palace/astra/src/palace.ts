import * as T from 'three'
import {paintedBeam,hangingLantern,ridgeBeast,needles} from './ornament'
import { type Palette, Workshop, V, TAU, rng, surface } from './craft'
const v=(a:number[],b:number[],t:number)=>V(...a as [number,number,number]).lerp(V(...b as [number,number,number]),t)
export const islands=[
  {x:0,z:-1,y:8,r:17,d:13.8}, {x:-26,z:-11,y:5,r:6.8,d:6.9},{x:26,z:-11,y:5,r:6.8,d:6.9},
  {x:-27,z:11,y:2.5,r:7.6,d:6.7},{x:27,z:11,y:2.5,r:7.6,d:6.7},{x:0,z:32,y:1.7,r:8.3,d:6},{x:0,z:-25,y:4.3,r:7.6,d:6.8}
]
function signboard(text:string){
 const c=document.createElement('canvas');c.width=768;c.height=256;const ctx=c.getContext('2d')!
 ctx.fillStyle='#123c38';ctx.fillRect(0,0,768,256);ctx.strokeStyle='#d8a753';ctx.lineWidth=9;ctx.strokeRect(6,6,756,244);ctx.lineWidth=2;ctx.strokeRect(20,20,728,216)
 ctx.fillStyle='#ffe5a4';ctx.font='bold 157px "Songti SC","STSong",serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText([...text].reverse().join(''),384,134)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return new T.MeshStandardMaterial({map:t,roughness:.69,emissiveMap:t,emissive:0x98682e,emissiveIntensity:.4})
}
export function buildPalace(scene:T.Scene,m:Palette){
 const w=new Workshop(),box=(mat:T.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>w.add('box',mat,x,y,z,a,b,c)
 const painted=paintedBeam(),foliage=needles(),scarlet=new T.MeshStandardMaterial({color:0xb9351f,emissive:0xee4c12,emissiveIntensity:.68,roughness:.74})
 function panel(x:number,y:number,z:number,width:number,h:number,side=1){const g=new T.PlaneGeometry(width,h);if(side<0)g.rotateY(Math.PI);g.translate(x,y,z);w.shape(g,painted)}
 function roof(x:number,y:number,z:number,halfW:number,halfD:number,h:number,mat:T.Material,upper?:{w:number,d:number}){
  const cornerLift=Math.min(halfD*.21,h*.41), ridgeHalf=halfW*.60
  for(let side=0;side<4;side++){
   const front=side%2===0,sign=side<2?1:-1
   function profile(s:number,t:number){
    const edgeW=upper?T.MathUtils.lerp(halfW,upper.w,t):T.MathUtils.lerp(halfW,ridgeHalf,Math.min(t/.66,1)),edgeD=upper?T.MathUtils.lerp(halfD,upper.d,t):halfD*(1-t)
    const lift=cornerLift*Math.pow(Math.abs(s),4.7)*Math.pow(1-t,2.1)
    const top=y+h*(.30*t+.70*t*t)+lift
    return front?V(x+s*edgeW,top,z+sign*edgeD):V(x+sign*edgeW,top,z+s*edgeD)
   }
   const nu=front?28:18,nv=12,ps:number[]=[],uv:number[]=[],ids:number[]=[]
   for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
     const s=i/nu*2-1,t=j/nv*(front||upper?1:.66),p=profile(s,t);ps.push(...p.toArray());uv.push(i/nu*(front?halfW:halfD)*.67,t*.88)
     if(i&&j){const a=j*(nu+1)+i;ids.push(a-1,a-nu-2,a,a,a-nu-2,a-nu-1)}
   }
   w.shape(surface(ps,ids,uv),mat)
   let prev=profile(-1,0)
   for(let i=1;i<=nu;i++){const next=profile(i/nu*2-1,0);w.rod(prev,next,halfW*.011+.032,m.gold);w.rod(prev.clone().add(V(0,-.12,0)),next.clone().add(V(0,-.12,0)),.19,m.wood,true);prev=next}
   // Moulded half-round tile courses catch a continuous grazing highlight.
   const ribs=Math.max(6,Math.round((front?halfW:halfD)*4))
   for(let i=1;i<ribs;i++){const s=i/ribs*2-1;let a=profile(s,0)
    for(let k=1;k<=5;k++){const b=profile(s,k/5*(front||upper?1:.66));w.rod(a,b,Math.min(.078,halfW*.014),mat);a=b}
    if(front&&i%2===0){const p=profile(s,0);w.add('orb',m.gold,p.x,p.y,p.z,.083,.086,.079)}
   }
   if(!front&&!upper){
    const a=profile(-1,.66),b=profile(1,.66),c=profile(0,1),pts=[...a.toArray(),...b.toArray(),...c.toArray()]
    w.shape(surface(pts,[0,1,2],[0,0,1,0,.5,1]),m.wood)
    for(let j=1;j<10;j++){const f=j/10,base=a.clone().lerp(b,f),tip=base.clone();tip.y+=(c.y-base.y)*(1-Math.abs(2*f-1));w.rod(base,tip,.073,m.red,true)}
    w.rod(a,c,.1,m.gold);w.rod(c,b,.1,m.gold);w.rod(a,b,.15,m.teal,true)
   }
   // A coffered underside and rounded fascia give the overhang a readable thickness.
   
   for(let j=0;j<nu;j++){const a=profile(j/nu*2-1,0),b=profile((j+1)/nu*2-1,0)
    const c=a.clone().lerp(V(x,y,z),.28),d=b.clone().lerp(V(x,y,z),.28)
    for(const pt of [a,b,c,d])pt.y-=.13
    w.shape(surface([...a.toArray(),...b.toArray(),...c.toArray(),...d.toArray()],[0,2,1,1,2,3],[0,0,1,0,0,1,1,1]),m.wood)
   }
   if(front)for(const s of [-1,1]){
    const start=upper?1:.66;let a=profile(s,start);for(let k=1;k<=9;k++){const b=profile(s,start*(1-k/9));w.rod(a,b,.12,m.gold);a=b}
    const tip=a.clone().add(V(s*.27,.23,sign*.20)),crest=tip.clone().add(V(s*.12,.28,sign*.10)),beak=crest.clone().add(V(-s*.10,.12,sign*.035))
    w.rod(a,tip,.115,m.gold);w.rod(tip,crest,.078,m.gold);w.rod(crest,beak,.045,m.gold);w.add('orb',m.gold,beak.x,beak.y,beak.z,.050,.066,.048)
    if(halfW>5){for(let j=1;j<5;j++){const p=profile(s,j*.074);w.add('orb',m.gold,p.x,p.y+.17,p.z,.105,.18,.12)}}
   }
  }
  if(upper)return
  w.rod(V(x-ridgeHalf,y+h,z),V(x+ridgeHalf,y+h,z),.14,m.gold)
  for(const s of [-1,1]){if(halfW>4)ridgeBeast(w,m,V(x+s*(ridgeHalf-.11),y+h,z),s,Math.min(1.35,halfW*.17));let p=V(x+s*ridgeHalf,y+h,z);for(const [dx,dy] of [[.2,.36],[.04,.3],[-.18,.21]]){const b=p.clone().add(V(dx*s,dy,0));w.rod(p,b,.105,m.gold);p=b}}
 }
 function post(x:number,y:number,z:number,h:number,r:number){
  w.add('cyl',m.jade,x,y+.12,z,r*1.36,.24,r*1.36);w.add('cyl',m.red,x,y+h/2+.1,z,r,h-.16,r)
  for(const yy of [y+.29,y+h-.2])w.add('cyl',m.gold,x,yy,z,r*1.05,.095,r*1.05)
 }
 function brackets(x:number,y:number,z:number,s:number){
  for(const sign of [-1,1]){w.rod(V(x,y-.25*s,z),V(x+sign*.54*s,y+.18*s,z),.18*s,m.teal,true);w.rod(V(x,y-.1*s,z),V(x,y+.32*s,z+sign*.46*s),.16*s,m.red,true)}
  box(m.teal,x,y+.23*s,z,1.33*s,.16*s,.34*s);box(m.gold,x,y+.35*s,z,.82*s,.11*s,.37*s)
 }
 function hall(x:number,y:number,z:number,width:number,depth:number,levels:number){
  const scale=width/17
  for(let l=0;l<levels;l++){
   const a=width*(1-l*.155)/2,d=depth*(1-l*.145)/2,h=(l===0?3.65:1.87)*scale
   box(l===0?m.jade:m.teal,x,y+.085*scale,z,a*2+.20*scale,.17*scale,d*2+.15*scale)
   box(m.red,x,y+h*.48,z,a*1.78,h*.94,d*1.67)
   for(const side of [-1,1]){
    const zz=z+side*d*.847
    for(let i=0;i<7;i++){
     const xx=x+(i-3)*a*.242,pw=a*.202,ph=h*.63
     box(m.wood,xx,y+h*.53,zz,pw+.13*scale,ph+.16*scale,.12*scale)
     box(m.paper,xx,y+h*.53,zz+side*.079*scale,pw,ph,.035*scale)
     for(let k=1;k<4;k++)box(m.wood,xx+pw*(k/4-.5),y+h*.53,zz+side*.11*scale,.048*scale,ph,.034*scale)
     for(const q of [-.24,.15,.34])box(m.wood,xx,y+h*.53+q*ph,zz+side*.115*scale,pw,.048*scale,.036*scale)
    }
    for(let i=0;i<=6;i++){const xx=x+a*(i/3-1);post(xx,y,z+side*d,h,.235*scale);brackets(xx,y+h-.18*scale,z+side*d,scale)}
    for(let i=0;i<3;i++){
     const zz=z+(i-1)*d*.52,xx=x+side*a*.898
     box(m.paper,xx,y+h*.54,zz,.055*scale,h*.58,d*.34)
     for(const u of [-.1,0,.1])box(m.wood,xx+side*.04*scale,y+h*.54,zz+u*d,.05*scale,h*.58,.06*scale)
    }
   }
   for(const yy of [h-.23*scale,h+.04*scale]){box(m.teal,x,y+yy,z,a*2+.78*scale,.24*scale,d*2+.71*scale);box(m.gold,x,y+yy+.12*scale,z,a*2+.83*scale,.065*scale,d*2+.74*scale)}
   for(const side of [-1,1]){panel(x,y+h+.045*scale,z+side*(d+.363*scale),a*2+.61*scale,.21*scale,side)
    if(l===0)for(const bay of [-.82,-.50,.50,.82])hangingLantern(w,m,scarlet,x+a*bay,y+h+.04*scale,z+side*(d+.51*scale),scale*.92)}
   const last=l===levels-1,rh=(last?3.3:1.5)*scale
   const upper=last?undefined:{w:width*(1-(l+1)*.155)/2+.08*scale,d:depth*(1-(l+1)*.145)/2+.06*scale}
   roof(x,y+h+.1*scale,z,a+1.34*scale,d+1.12*scale,rh,l===1?m.celadon:m.tile,upper)
   if(l===0&&levels===3){const plaque=new T.Mesh(new T.PlaneGeometry(3.8*scale,1.14*scale),signboard('凌霄宝殿'));plaque.position.set(x,y+h-.36*scale,z+d+.29*scale);scene.add(plaque)}
   // Each upper nave seats on the lower roof deck, above its perimeter.
   y+=h+.1*scale+rh
  }
 }
 function railing(a:T.Vector3,b:T.Vector3,step=1.65){
  const n=Math.ceil(a.distanceTo(b)/step),height=.93
  for(let j=0;j<=n;j++){const p=a.clone().lerp(b,j/n);box(m.jade,p.x,p.y+.42,p.z,.28,.85,.28);w.add('orb',m.jade,p.x,p.y+1.01,p.z,.207,.25,.207)
   if(j<n){const q=a.clone().lerp(b,(j+1)/n)
    for(const h of [.24,height*.79])w.rod(p.clone().add(V(0,h,0)),q.clone().add(V(0,h,0)),h<.3?.19:.145,m.jade,true)
    const delta=q.clone().sub(p),mid=p.clone().lerp(q,.5)
    for(const sign of [-1,1]){const tip=mid.clone().addScaledVector(delta,sign*.26).add(V(0,.48,0));w.rod(mid.clone().add(V(0,.27,0)),tip,.09,m.jade,true);w.rod(tip,mid.clone().add(V(0,.68,0)),.09,m.jade,true)}
   }
  }
 }
 function terrace(x:number,y:number,z:number,a:number,d:number,height:number,rails=true){
  const ring=(A:number,D:number)=>[[-.82*A,-D],[.82*A,-D],[A,-.78*D],[A,.78*D],[.82*A,D],[-.82*A,D],[-A,.78*D],[-A,-.78*D]]
  const levels=[[0,1],[.15,1],[.22,.975],[.30,.95],[.38,.958],[.70,.954],[.77,.98],[.87,1.012],[1,1.012]]
  const ps:number[]=[],ids:number[]=[],uv:number[]=[]
  for(const [u,k] of levels){for(const [xx,zz] of ring(a*k,d*k)){ps.push(x+xx,y+height*u,z+zz);uv.push(xx*.21+zz*.08,u)}}
  for(let j=1;j<levels.length;j++)for(let k=0;k<8;k++){const i=(j-1)*8+k,b=(j-1)*8+(k+1)%8;ids.push(i,i+8,b,b,i+8,b+8)}
  for(let k=1;k<7;k++)ids.push(64,64+k+1,64+k)
  w.shape(surface(ps,ids,uv),m.jade)
  if(rails){const corners=ring(a*.985,d*.985);corners.forEach((p,i)=>{const q=corners[(i+1)%8],a=V(x+p[0],y+height,z+p[1]),b=V(x+q[0],y+height,z+q[1])
   if(i%2===0){railing(a,a.clone().lerp(b,.33));railing(a.clone().lerp(b,.67),b)}else railing(a,b)
  })}
 }
 function pagoda(x:number,y:number,z:number){
  const n=8
  for(let l=0;l<9;l++){
   const r=3.45-l*.247,h=1.64-l*.058,rim=r*1.26
   w.add('oct',m.red,x,y+h*.45,z,r*.87,h*.94,r*.87)
   for(let k=0;k<n;k++){
    const a=k*TAU/n,b=(k+1)*TAU/n,mid=(a+b)/2,p=V(Math.sin(a),0,Math.cos(a)),q=V(Math.sin(b),0,Math.cos(b))
    const ar=V(x+p.x*r*.90,y,z+p.z*r*.9),br=V(x+q.x*r*.90,y,z+q.z*r*.9)
    post(ar.x,y,ar.z,h,r*.055);const c=ar.clone().lerp(br,.5),ww=ar.distanceTo(br)*.72
    w.add('box',m.paper,c.x,y+h*.5,c.z,ww,h*.68,.055,mid)
    for(const u of [.34,.5,.66]){const pp=ar.clone().lerp(br,u);w.add('box',m.wood,pp.x,y+h*.5,pp.z,.057,h*.72,.1,mid)}
    const ps:number[]=[],ids:number[]=[],uv:number[]=[]
    const get=(s:number,t:number)=>{const dir=p.clone().lerp(q,s),rr=rim*(1-.62*t);return V(x+dir.x*rr,y+h+.20*(1-t)**2*Math.abs(2*s-1)**3+r*(.07*t+.24*t*t),z+dir.z*rr)}
    for(let j=0;j<=5;j++)for(let i=0;i<=6;i++){const pt=get(i/6,j/5);ps.push(...pt.toArray());uv.push(i/6*.95,j/5*.55);if(i&&j){const ii=j*7+i;ids.push(ii-1,ii,ii-8,ii,ii-7,ii-8)}}
    w.shape(surface(ps,ids,uv),l%3===0?m.tile:m.celadon)
    for(let i=0;i<6;i++)w.rod(get(i/6,0),get((i+1)/6,0),.065,m.gold)
    w.rod(get(0,0),get(0,0).addScaledVector(p,.20).add(V(0,.23,0)),.075,m.gold)
   }
   w.add('oct',m.teal,x,y+h-.12,z,r*1.02,.22,r*1.02);y+=h+r*.22
  }
  w.add('tip',m.gold,x,y+.62,z,.74,1.4,.74)
  for(let j=0;j<4;j++)w.add('orb',m.gold,x,y+1.05+j*.25,z,.25-j*.048,.17,.25-j*.048)
  w.add('tip',m.gold,x,y+2.12,z,.10,.72,.10)
  return y+2.48
 }
 function bridge(a:number[],b:number[],width:number,rise:number){
  const dir=V(b[0]-a[0],0,b[2]-a[2]).normalize(),normal=V(-dir.z,0,dir.x)
  const pt=(t:number,side:number,under=false)=>{const p=v(a,b,t),arc=4*t*(1-t);p.y+=rise*arc-(under?.52+2.05*(1-arc)**2:0);return p.addScaledVector(normal,side)}
  const n=28,ps:number[]=[],uv:number[]=[],ids:number[]=[]
  for(let j=0;j<=n;j++){for(const [s,u] of [[-1,0],[1,0],[1,1],[-1,1]]){const p=pt(j/n,s*width/2,!!u);ps.push(...p.toArray());uv.push(j*.18,(s+1)/2+u*.23)}}
  for(let j=0;j<n;j++)for(let k=0;k<4;k++){const i=j*4+k,b=j*4+(k+1)%4;ids.push(i,b,i+4,b,b+4,i+4)}
  w.shape(surface(ps,ids,uv),m.jade)
  for(const sign of [-1,1]){
   for(let j=0;j<n;j++){const a=pt(j/n,sign*(width/2+.015),true),b=pt((j+1)/n,sign*(width/2+.015),true);w.rod(a,b,.19,m.stoneLine,true)}
   const pieces=Math.ceil(v(a,b,0).distanceTo(v(a,b,1))/2.15)
   for(let j=0;j<pieces;j++)railing(pt(j/pieces,sign*(width/2-.12)),pt((j+1)/pieces,sign*(width/2-.12)),3.3)
  }
 }
 // Eroded columnar limestone. A coherent fluted perimeter connects the strata.
 function crag(x:number,y:number,z:number,rx:number,rz:number,depth:number,small=false){
  const n=small?18:76,nv=small?10:36,phase=rng()*TAU,drift=rng()*2-1,ps:number[]=[],uv:number[]=[],cs:number[]=[],ids:number[]=[]
  for(let j=0;j<=nv;j++){
   const t=j/nv,profile=.13+.88*Math.sin(t*Math.PI*.52)**.70+.09*Math.sin(t*7+phase)*(1-t)
   for(let i=0;i<=n;i++){
    const a=TAU*i/n,flutes=.12*Math.sin(7*a+phase+.6*t)+.075*Math.sin(13*a-phase+t)+.055*Math.sin(27*a+phase*.7+.5*t),breaks=.033*Math.sin(19*t+.5*Math.sin(a*7))+.019*Math.cos(38*t+a*3)
    const k=profile*(1+flutes+breaks+.025*Math.sin(5*a+11*t+phase)+.016*Math.sin(34*a-2*t)),px=x+rx*(Math.cos(a)*k+drift*(1-t)*.39),pz=z+rz*(Math.sin(a)*k-.19*(1-t)),rawY=y-depth*(1-t)+(Math.sin(a*9+phase)*.36+Math.cos(a*5)*.54)*t,py=z===32&&Math.abs(px)<3&&pz>35.8?Math.min(rawY,2.19-Math.max(0,pz-36.1)*.63):rawY
    ps.push(px,py,pz);uv.push(i/n*(small?2.8:8),t*2.9)
    const c=new T.Color().setRGB(.077+.11*t,.106+.13*t,.124+.125*t)
    const fold=.74+.28*Math.sin(a*13+phase+.32*t)+.15*Math.sin(a*27)+.16*Math.cos(t*20+a*4)
    c.multiplyScalar(fold*(small?1.17:1));if(t>.91)c.lerp(new T.Color(.14,.20,.126),.36)
    cs.push(c.r,c.g,c.b);if(i&&j){const p=j*(n+1)+i;ids.push(p-1,p,p-n-2,p,p-n-1,p-n-2)}
   }
  }
  for(let i=1;i<n-1;i++)ids.push(nv*(n+1),nv*(n+1)+i+1,nv*(n+1)+i)
  w.shape(surface(ps,ids,uv,cs),m.rock)
 }
 function pine(x:number,y:number,z:number,s:number){
  if(z>25&&Math.abs(x)<3.5+s)return
  let base=V(x,y,z),lean=(rng()-.5)*.7*s
  for(let j=0;j<3;j++){const b=V(x+lean*(j+1)/3,y+(j+1)*.85*s,z+.14*j*s);w.rod(base,b,(.15-.028*j)*s,m.wood);base=b
   for(let k=0;k<3;k++){const a=TAU*(k/3+rng()*.20+j*.28),r=(1.04-j*.20)*s,bough=b.clone().add(V(Math.cos(a)*r,.26*s,Math.sin(a)*r));w.rod(b,bough,.076*s,m.wood)
    for(let h=0;h<4;h++){const off=rng()*.42*s;w.add('leaf',m.pine,bough.x+Math.cos(h*1.6)*off,bough.y+.18*s+rng()*.13*s,bough.z+Math.sin(h*1.6)*off,(.40+rng()*.24)*s,(.14+rng()*.08)*s,(.40+rng()*.25)*s,rng()*TAU);w.add('spray',foliage,bough.x+Math.cos(h*1.6)*off,bough.y+.10*s,bough.z+Math.sin(h*1.6)*off,1.52*s,.91*s,1,h*1.58+a)}
   }}
 }
 for(let j=0;j<islands.length;j++){
  const {x,y,z,r,d}=islands[j];crag(x,y,z,r,d,j===0?35:22+rng()*9)
  const count=j===0?36:15
  for(let k=0;k<count;k++){const a=TAU*k/count+rng()*.15,rr=r*(.08+rng()*.15),py=y-1.6-rng()*8.6;crag(x+Math.cos(a)*r*.92,py,z+Math.sin(a)*d*.91,rr,rr*.82,12+rng()*19,true)
   if(k%2===0)pine(x+Math.cos(a)*r*.96,py+.25,z+Math.sin(a)*d*.93,.54+rng()*.54)
  }
 }
 for(const side of [-1,1]){pine(side*12.6,9.45,5.3,.88);pine(side*14.1,9.45,-2.1,1.09);pine(side*12.8,9.45,-7.8,.79)}
 terrace(0,8.1,-1,15.7,12.65,1.35);terrace(0,9.45,-1.9,12.1,9.12,1.13);terrace(0,10.58,-2.5,10.1,6.16,.85)
 hall(0,11.43,-2.5,18.85,9.4,3)
 for(let i=0;i<14;i++){const z=3.66+i*.53,top=11.43-i*(1.98/13);box(m.jade,0,top-.19,z,4.45,.38,.55);for(const sign of [-1,1])box(m.stoneLine,sign*2.28,top+.07,z,.14,.22,.55)}
 for(const side of [-1,1]){const x=side*3.75,z=9.55,y=9.45;box(m.jade,x,y+.16,z,.94,.32,.94);w.add('oct',m.jade,x,y+.45,z,.48,.32,.48)
  w.add('cyl',m.jade,x,y+1.72,z,.23,2.28,.23);w.add('cyl',m.gold,x,y+2.87,z,.31,.12,.31)
  for(const s of [-1,1]){w.rod(V(x,y+2.57,z),V(x+s*.62,y+2.79,z),.14,m.jade);w.add('orb',m.jade,x+s*.59,y+2.79,z,.20,.16,.15)}
  w.add('orb',m.gold,x,y+3.08,z,.221,.26,.221);w.add('tip',m.jade,x,y+3.32,z,.12,.30,.12)}
 const pagodaTops:T.Vector3[]=[]
 for(const s of [-1,1]){
  terrace(26*s,5.15,-11,5.15,4.95,1);const y=pagoda(26*s,6.15,-11);pagodaTops.push(V(26*s,y,-11))
  terrace(27*s,2.65,11,5.95,4.65,1);hall(27*s,3.65,11,8.15,5.3,2)
  bridge([s*14.9,9.45,-5],[s*21.25,6.15,-10],2.6,1.1)
  bridge([s*15.15,9.42,3.4],[s*21.3,3.65,10.7],2.7,1.02)
  bridge([s*26,6.1,-6.24],[s*27,3.65,6.48],2.45,1.26)
 }
 terrace(0,4.43,-25,5.8,4.7,1);hall(0,5.43,-25,7.65,4.6,2);bridge([0,9.45,-13.5],[0,5.43,-20.45],2.7,.9)
 terrace(0,1.75,32,7.3,4.47,.89);bridge([0,9.45,11.58],[0,2.64,27.57],3.82,1.55)
 const gy=2.64
 for(const x of [-5.5,-2.58,2.58,5.5]){
  const h=Math.abs(x)<3?7.0:5.0;post(x,gy,32,h,.33);brackets(x,gy+h-.12,32,1.25)
  for(const side of [-1,1]){const a=V(x,gy+.22,32+side*1.22),b=V(x,gy+2.47,32+side*.13);w.rod(a,b,.3,m.red,true)}
 }
 for(const s of [-1,1]){box(m.red,s*4.04,gy+4.52,32,3.3,.67,.62);box(m.teal,s*4.04,gy+4.91,32,3.7,.25,.9);roof(s*4.15,gy+5.06,32,2.01,1.14,.99,m.celadon)}
 box(m.red,0,gy+5.4,32,5.54,.42,.64);box(m.teal,0,gy+6.58,32,5.8,.7,.85);roof(0,gy+7.02,32,3.52,1.64,1.52,m.tile)
 for(const side of [-1,1]){panel(0,gy+5.4,32+side*.325,5.54,.37,side);for(const x of [-4.15,4.15])hangingLantern(w,m,scarlet,x,gy+4.34,32+side*.41,.89)}
 const gateSign=new T.Mesh(new T.PlaneGeometry(3,.92),signboard('南天门'));gateSign.position.set(0,gy+6.43,32.49);scene.add(gateSign)
 for(let j=0;j<18;j++){const yy=gy-j*.27,zz=36.2+j*.48;box(m.jade,0,yy-.24,zz,4.04,.48,.5);if(j%3===0)for(const s of [-1,1]){box(m.jade,s*1.96,yy+.32,zz,.27,.64,.27);w.add('orb',m.jade,s*1.96,yy+.72,zz,.19,.19,.19)}}
 for(const s of [-1,1]){railing(V(s*1.96,gy,36.2),V(s*1.96,gy-4.6,44.36),1.7)}
 w.finish(scene);return pagodaTops
}
