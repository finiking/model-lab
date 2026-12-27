import * as T from 'three'
import {Workshop,geo,relief,profile,lerp,between,type P,type Part} from './workshop'
import {mat, gablePaint, soffit, powder} from './materials'
type Pair=[number,number]
type Surface=(u:number,t:number)=>P
export function crossPlan(a:number,b:number,c:number):Pair[] {
  return [[-a,c],[a,c],[a,b],[b,b],[b,a],[c,a],[c,-a],[b,-a],[b,-b],[a,-b],[a,-c],[-a,-c],[-a,-b],[-b,-b],[-b,-a],[-c,-a],[-c,a],[-b,a],[-b,b],[-a,b]]
}
const fish=relief(s=>{
  s.moveTo(-.04,0);s.quadraticCurveTo(.23,.02,.24,.25);s.bezierCurveTo(.32,.38,.37,.44,.32,.57)
  s.quadraticCurveTo(.28,.48,.20,.49);s.quadraticCurveTo(.13,.50,.12,.60)
  s.bezierCurveTo(.03,.49,.06,.35,.15,.30);s.quadraticCurveTo(.14,.20,.06,.18)
  s.lineTo(-.12,.23);s.quadraticCurveTo(-.20,.22,-.17,.16);s.lineTo(-.06,.13);s.lineTo(-.15,.10);s.lineTo(-.15,.05);s.closePath()
},.13)
const tip=(a:P,b:P,t:number):P=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
const lift=(p:P,y:number):P=>[p[0],p[1]+y,p[2]]
export function roofs(w:Workshop) {
  function crown(p:Part,point:P,rot:number,size:number){
    w.put(p,fish,mat.gilt,point,[size,size,size],[0,rot,0])
    for(let k=0;k<4;k++){
      const x=(.105+k*.028)*size
      w.put(p,geo.sphere,mat.deepGold,[point[0]+x*Math.cos(rot),point[1]+(.22+k*.063)*size,point[2]-x*Math.sin(rot)],[.078*size,.02*size,.079*size],[0,rot,.5])
    }
  }
  function ridge(p:Part,f:(t:number)=>P,r:number,animals=false) {
    for(let i=0;i<12;i++){
      w.stick(p,mat.deepGold,f(i/12),f((i+1)/12),r*1.13)
      w.stick(p,mat.gilt,lift(f(i/12),r*.8),lift(f((i+1)/12),r*.8),r*.70)
    }
    if(animals){
      const a=f(0),b=f(.1),ang=-Math.atan2(a[2]-b[2],a[0]-b[0])
      for(let i=0;i<5;i++){
        const pt=lift(f(.09+i*.097),r*1.38),sc=1.05-i*.06
        const ornament=(x:number,y:number,z:number):P=>[pt[0]+(x*Math.cos(ang)+z*Math.sin(ang))*sc,pt[1]+y*sc,pt[2]+(-x*Math.sin(ang)+z*Math.cos(ang))*sc]
        const body=i===0?.098:.081
        w.put(p,geo.sphere,mat.deepGold,ornament(0,.090,0),[body*sc,.052*sc,.043*sc],[0,ang,.10])
        w.stick(p,mat.gilt,ornament(.041,.085,0),ornament(.080,.19,0),.033*sc)
        w.put(p,geo.sphere,mat.gilt,ornament(.093,.188,0),[.054*sc,.038*sc,.034*sc],[0,ang,.14])
        for(const leg of [-1,1]){
          w.stick(p,mat.deepGold,ornament(leg*.051,.08,.022),ornament(leg*.068,.004,.033),.019*sc)
          w.put(p,geo.cone,mat.gilt,ornament(.076,.225,leg*.018),[.014*sc,.071*sc,.016*sc],[0,ang,-.34])
        }
        w.stick(p,mat.gilt,ornament(-.06,.074,0),ornament(-.105,.127,0),.023*sc)
        w.stick(p,mat.gilt,ornament(-.105,.127,0),ornament(-.091,.170,0),.016*sc)
      }
      const end=f(0)
      w.put(p,fish,mat.gilt,lift(end,.015),[.58,.55,.62],[0,ang,0])
    }
  }
  function cover(p:Part,rf:Part,f:Surface,spacing=.145,edged=true){
    const a=f(0,0),b=f(1,0),width=Math.hypot(b[0]-a[0],b[2]-a[2])
    const cols=Math.max(3,Math.round(width/spacing)),rows=7
    const ps:number[]=[],uv:number[]=[],idx:number[]=[]
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      ps.push(...f(i/cols,j/rows));uv.push(i/cols,j/rows)
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const n=j*(cols+1)+i;idx.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2)
    }
    // Keep all top faces upward when mapping opposite sides of a gable.
    const va=new T.Vector3(...f(.45,.4)),vb=new T.Vector3(...f(.45,.41)),vc=new T.Vector3(...f(.46,.4))
    if(vb.sub(va).cross(vc.sub(va)).y<0)idx.reverse()
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();w.unique(p,g,mat.field);w.unique(p,g.clone().translate(0,-.055,0),soffit)
    const coating=w.unique(p,g.clone().translate(0,.063,0),powder);coating.castShadow=false
    const dir=new T.Vector3(...f(.5,.1)).sub(new T.Vector3(...f(.5,0))).setY(0).normalize()
    for(let i=0;i<cols;i++){
      const u=(i+.5)/cols,first=f(u,0)
      const clr=new T.Color().setScalar(between(.78,1.16))
      for(let j=0;j<rows;j++){
        const start=lift(f(u,j/rows),.018),end=lift(f(u,(j+1)/rows),.018)
        w.stick(p,mat.tiles,start,end,spacing*.33,spacing*.33,geo.tile,clr)
        w.stick(p,mat.tiles,start,tip(start,end,.085),spacing*.365,spacing*.365,geo.tile,clr)
      }
      if(edged){
        const out:P=[first[0]-dir.x*.068,first[1]-.026,first[2]-dir.z*.068]
        w.stick(p,mat.gilt,out,[first[0]+dir.x*.03,first[1]-.026,first[2]+dir.z*.03],spacing*.45)
        w.put(p,geo.sphere,mat.cream,[out[0]-dir.x*.006,out[1],out[2]-dir.z*.006],[.025,.025,.025])
        if(i%2===0){
          for(let j=0;j<4;j++)w.stick(rf,mat.wood,lift(f(u,j/4),-.125),lift(f(u,(j+1)/4),-.125),.044)
          w.stick(rf,mat.mint,lift(f(u,0),-.125),lift(f(u,.020),-.125),.046)
        }
      }
    }
    if(edged)for(let i=0;i<cols;i++){
      w.stick(p,mat.deepGold,lift(f(i/cols,0),-.083),lift(f((i+1)/cols,0),-.083),.059)
      w.stick(p,mat.teal,lift(f(i/cols,0),-.118),lift(f((i+1)/cols,0),-.118),.027)
    }
  }
  function skirt(outer:Pair[],inner:Pair[],y:number,rise:number,travel:number,up:number,name:string) {
    for(let i=0;i<outer.length;i++){
      const j=(i+1)%outer.length
      const mid=outer[i].map((n,k)=>(n+outer[j][k])/2)
      const spread=outer.length>4?.34:.135
      const p=w.part(name,[mid[0]*spread,travel,mid[1]*spread]),rf=w.part('椽望 · '+name,[mid[0]*(spread+.12),travel-1.35,mid[1]*(spread+.12)])
      const turn=(n:number)=>{
        const prev=outer[(n+outer.length-1)%outer.length],cur=outer[n],next=outer[(n+1)%outer.length]
        return ((cur[0]-prev[0])*(next[1]-cur[1])-(cur[1]-prev[1])*(next[0]-cur[0]))<0?1:.03
      }
      const f:Surface=(u,t)=>{
        const edge=up*(turn(i)*Math.pow(1-u,4)+turn(j)*Math.pow(u,4))
        return [lerp(lerp(outer[i][0],outer[j][0],u),lerp(inner[i][0],inner[j][0],u),t),
          y+rise*(.23*t+.77*t*t)+edge*(1-t)*(1-t),
          lerp(lerp(outer[i][1],outer[j][1],u),lerp(inner[i][1],inner[j][1],u),t)]
      }
      cover(p,rf,f);ridge(p,t=>f(0,t),.072,turn(i)>.5)
      ridge(p,t=>f(t,1),.057)
    }
  }
  skirt(crossPlan(1.90,3.55,4.87),crossPlan(1.23,2.52,3.99),5.48,.94,5.52,.41,'下层腰檐')
  // Four subsidiary hip-and-gable roofs project from the second eave.
  for(let side=0;side<4;side++){
    const ang=side*Math.PI/2,co=Math.cos(ang),si=Math.sin(ang)
    const pt=(x:number,y:number,z:number):P=>[x*co+z*si,y,-x*si+z*co]
    const p=w.part('抱厦歇山顶',pt(0,7.77,2.42)),r=w.part('抱厦角梁',pt(0,6.47,2.65))
    const hw=2.15,deep=1.28,cz=3.20,y=6.85,top=8.05
    for(const sideZ of [-1,1]){
      const f:Surface=(u,t)=>{const width=lerp(hw,1.2,Math.min(1,t/.6))
        return pt((u*2-1)*width,y+(top-y)*(.23*t+.77*t*t)+.42*Math.pow(Math.abs(u*2-1),4)*(1-t)*(1-t),cz+sideZ*deep*(1-t))}
      cover(p,r,f)
      for(const u of [0,1])ridge(p,t=>f(u,t*.6),.072,true)
    }
    for(const s of [-1,1]){
      const slope:Surface=(u,t)=>pt(s*lerp(hw,1.2,t),y+.49*(.28*t+.72*t*t)+.42*Math.pow(Math.abs(u*2-1),4)*(1-t)*(1-t),cz+(u*2-1)*lerp(deep,deep*.4,t))
      cover(p,r,slope)
      for(let k=0;k<10;k++){
        const z=(k-4.5)*deep*.08,height=.69*(1-Math.abs((k-4.5)/5))
        w.box(p,mat.screen,pt(s*1.195,7.35+height/2,cz+z),[.09,height+.05,deep*.081],ang)
      }
      for(const sz of [-1,1])w.stick(p,mat.gilt,pt(s*1.21,7.35,cz+sz*deep*.4),pt(s*1.21,top,cz),.062)
      crown(p,pt(s*1.10,top+.05,cz),ang+(s<0?Math.PI:0),.75)
    }
    ridge(p,t=>pt(lerp(-1.21,1.21,t),top+.02,cz),.089)
  }
  const outer:Pair[]=[[-3.20,3.20],[3.20,3.20],[3.20,-3.20],[-3.20,-3.20]]
  const inner:Pair[]=outer.map(([x,z])=>[x*.5,z*.5])
  skirt(outer,inner,8.21,1.32,11.42,.57,'上层大屋面')
  const W=1.6,base=9.53,peak=10.78
  for(let s=0;s<4;s++){
    const ang=s*Math.PI/2,co=Math.cos(ang),si=Math.sin(ang)
    const pt=(x:number,y:number,z:number):P=>[x*co+z*si,y,-x*si+z*co]
    const p=w.part('上层十字脊',pt(0,11.42,.25)),rf=w.part('上架椽子',pt(0,10.0,.38))
    for(const side of [-1,1]){
      const f:Surface=(u,t)=>{const x=W*(1-t);return pt(side*x,base+(peak-base)*(.4*t+.6*t*t),lerp(x,W,u))}
      // Upper roof fans converge into the diagonal valley.
      const mapped:Surface=(u,t)=>{const z=W*u,span=W*u*(1-t);return pt(side*span,base+(peak-base)*(.4*(1-span/W)+.6*(1-span/W)**2),z)}
      cover(p,rf,mapped,.134,false)
      ridge(p,t=>f(1,t),.075)
    }
    const panelPos:number[]=[],panelUV:number[]=[],panelIdx:number[]=[]
    for(let k=0;k<=24;k++){
      const x=W*(k/12-1),t=1-Math.abs(x)/W,h=(peak-base)*(.4*t+.6*t*t)
      panelPos.push(...pt(x,base,W+.006),...pt(x,base+h,W+.006))
      panelUV.push(k/24,0,k/24,h/(peak-base))
      if(k<24)panelIdx.push(2*k,2*k+2,2*k+1,2*k+1,2*k+2,2*k+3)
    }
    const panelGeo=new T.BufferGeometry()
    panelGeo.setAttribute('position',new T.Float32BufferAttribute(panelPos,3));panelGeo.setAttribute('uv',new T.Float32BufferAttribute(panelUV,2));panelGeo.setIndex(panelIdx);panelGeo.computeVertexNormals();w.unique(p,panelGeo,gablePaint)
    for(let i=0;i<18;i++){
      const x=(i-8.5)*W/9,t=1-Math.abs(x)/W,h=(peak-base)*(.4*t+.6*t*t)
      w.box(p,i%3?mat.screen:mat.deepGold,pt(x,base+h/2,W-.065),[W/9+.001,h,.055],ang)
    }
    for(let k=0;k<3;k++)w.box(p,k===1?mat.painted:mat.gilt,pt(0,base+.02+k*.09,W+.01),[W*(1.91-.15*k),.08,.085],ang)
    ridge(p,t=>pt(0,peak+.02,W*t),.115)
    crown(p,pt(0,peak+.06,W-.12),ang-Math.PI/2,1.15)
  }
  const cap=w.part('鎏金宝顶',[0,13.85,0])
  const finial=profile([[.23,0],[.27,.07],[.24,.13],[.15,.19],[.19,.23],[.25,.29],[.25,.36],[.19,.44],[.09,.49],[.095,.54],[.14,.60],[.13,.67],[.07,.72],[.045,.77],[0,.91]],32)
  w.put(cap,finial,mat.gilt,[0,peak+.10,0],[1.16,1.14,1.16])
  return peak+.1+.91*1.14
}
