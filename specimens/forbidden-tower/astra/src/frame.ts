import * as T from 'three'
import {Workshop,geo,profile,relief,type P} from './workshop'
import {mat} from './materials'
import {crossPlan} from './roofs'

const baseShape=profile([[.27,0],[.29,.04],[.29,.09],[.23,.12],[.235,.16],[.26,.22],[.24,.27],[.17,.31]],24)
const arm=relief(s=>{
  s.moveTo(-.5,.10);s.lineTo(.5,.10);s.lineTo(.5,0);s.lineTo(.39,0)
  s.quadraticCurveTo(.35,-.095,.25,-.11);s.lineTo(.10,-.11);s.lineTo(.10,-.16)
  s.lineTo(-.10,-.16);s.lineTo(-.10,-.11);s.lineTo(-.25,-.11);s.quadraticCurveTo(-.37,-.09,-.39,0);s.lineTo(-.5,0);s.closePath()
},.18)
const lanternCap=profile([[.045,.076],[.086,.05],[.129,.018],[.185,0],[.18,-.019],[.141,-.026]],6)
const spandrel=relief(s=>{
  s.moveTo(0,0);s.lineTo(.64,0);s.quadraticCurveTo(.60,-.12,.48,-.10)
  s.quadraticCurveTo(.48,-.20,.35,-.16);s.quadraticCurveTo(.31,-.28,.22,-.23)
  s.quadraticCurveTo(.18,-.37,.10,-.34);s.lineTo(.05,-.42);s.lineTo(0,-.42);s.closePath()
},.13)
export function timber(w:Workshop) {
  const positions:[number,number][]=[[-2.44,-2.44],[2.44,-2.44],[2.44,2.44],[-2.44,2.44]]
  for(const a of [-1,1])for(const b of [-1,1])positions.push([a*1.22,b*3.82],[a*3.82,b*1.22])
  positions.push([-1.4,-1.4],[1.4,-1.4],[-1.4,1.4],[1.4,1.4],[-1.4,0],[1.4,0])
  for(const [x,z] of positions){
    const foot=w.part('莲瓣柱础',[x*.025,.50,z*.025])
    w.put(foot,baseShape,mat.marble,[x,3.2,z])
    const p=w.part('朱漆柱身',[x*.20,1.1,z*.20]),h=1.50
    w.put(p,geo.timber,mat.lacquer,[x,3.50+h/2,z],[.145,h,.145])
    w.put(p,geo.round,mat.deepGold,[x,3.54,z],[.15,.052,.15])
    w.box(p,mat.wood,[x,5.06,z],[.133,.18,.112])
    for(let side=0;side<4;side++)w.put(p,spandrel,mat.painted,[x,4.946,z],[.9,.88,1],[0,side*Math.PI/2,0])
    // The shoulders bear against the architrave. Four cheeks enclose its open mortise.
    const joint=w.part('柱头卯口',[x*.13,2.65,z*.13])
    for(const sign of [-1,1]){
      w.box(joint,mat.wood,[x+sign*.110,5.078,z],[.081,.16,.227])
      w.box(joint,mat.wood,[x,5.078,z+sign*.087],[.141,.16,.053])
    }
  }
  function panel(a:P,b:P,low:number,height:number,travel:number,upper=false){
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
    const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,rot=-Math.atan2(dz,dx)
    const p=w.part('菱花隔扇',[x*.61,travel,z*.61])
    const point=(u:number,y:number):P=>[x+dx*u/len,y,z+dz*u/len]
    const n=Math.max(1,Math.round(len/(upper?.61:.58))),width=len/n
    for(let j=0;j<n;j++){
      const u=-len/2+width*(j+.5),ww=width*.87
      const y0=low+height*.26,y1=low+height*.91,h=y1-y0
      w.box(p,mat.paper,point(u,(y0+y1)*.5),[ww,h,.048],rot)
      w.box(p,mat.lacquer,point(u,low+height*.13),[width*.97,height*.26,.084],rot)
      w.box(p,mat.screen,point(u,low+height*.14),[ww*.75,height*.15,.094],rot)
      for(const edge of [-1,1])w.box(p,mat.lacquer,point(u+edge*width*.47,low+height*.5),[.046,height,.104],rot)
      for(const yy of [low+.04,y0,y0+.08,y1,low+height-.025])w.box(p,mat.screen,point(u,yy),[width,.045,.111],rot)
      // True diagonal lattice slats clipped to each panel opening.
      for(const sign of [-1,1]){
        const pitch=upper?.21:.176
        for(let k=-ww;k<h+ww;k+=pitch){
          const ax=Math.max(-ww/2,sign===1?-k:k-h),bx=Math.min(ww/2,sign===1?h-k:k)
          if(bx-ax<.01)continue
          const pa=point(u+ax,y0+k+sign*ax),pb=point(u+bx,y0+k+sign*bx)
          const nx=-dz/len*.031,nz=dx/len*.031
          pa[0]+=nx;pb[0]+=nx;pa[2]+=nz;pb[2]+=nz
          w.stick(p,mat.screen,pa,pb,.019,.025,geo.box)
        }
      }
      w.box(p,mat.screen,point(u,(y0+y1)*.5),[.024,h,.092],rot)
    }
  }
  function bracket(x:number,z:number,y:number,r:number,travel:number,sc:number) {
    const p=w.part('斗拱 · 重昂铺作',[x*.16,travel,z*.16])
    const at=(a:number,up:number,b:number):P=>[x+(Math.cos(r)*a+Math.sin(r)*b)*sc,y+up*sc,z+(-Math.sin(r)*a+Math.cos(r)*b)*sc]
    const b=(m:T.Material,aa:number,yy:number,bb:number,s:P)=>w.box(p,m,at(aa,yy,bb),[s[0]*sc,s[1]*sc,s[2]*sc],r)
    b(mat.blue,0,.025,0,[.29,.105,.28]);b(mat.teal,0,.10,0,[.33,.08,.34])
    for(let j=0;j<3;j++){
      const len=.49+j*.19,yy=.16+j*.13
      w.put(p,arm,j%2?mat.mint:mat.teal,at(0,yy,0),[len*sc,.71*sc,sc],[0,r,0])
      w.put(p,arm,j%2?mat.teal:mat.blue,at(0,yy+.037,0),[len*.88*sc,.66*sc,.9*sc],[0,r+Math.PI/2,0])
      for(const k of [-1,1]){
        b(mat.deepGold,len*.39*k,yy+.107,0,[.135,.092,.18])
        b(mat.mint,0,yy+.12,len*.34*k,[.153,.095,.148])
      }
    }
  }
  function wallRing(poly:[number,number][],low:number,height:number,brY:number,tr:number,brTravel:number,scale:number,upper=false){
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1]
      const len=Math.hypot(dx,dz),rot=-Math.atan2(dz,dx),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
      panel([a[0],0,a[1]],[b[0],0,b[1]],low,height,tr,upper)
      const f=w.part('和玺彩画额枋',[x*.13,brTravel-.54,z*.13])
      // The ends of the lower lintels leave an open seat for the column-head cheeks.
      const socket=upper?0:.148
      w.box(f,mat.painted,[x,brY-.13,z],[Math.max(.05,len-2*socket),.265,.195],rot)
      for(const yy of [brY-.272,brY+.015])w.box(f,mat.deepGold,[x,yy,z],[len,.034,.215],rot)
      const n=Math.max(1,Math.round(len/(.72*scale)))
      for(let j=0;j<n;j++)bracket(a[0]+dx*j/n,a[1]+dz*j/n,brY,rot,brTravel,scale)
    }
  }
  wallRing(crossPlan(1.20,2.42,3.80),3.26,1.64,5.12,1.80,3.0,.85)
  wallRing(crossPlan(1.15,2.25,3.71),5.52,.81,6.56,4.76,5.57,.83,true)
  wallRing([[-2.08,2.08],[2.08,2.08],[2.08,-2.08],[-2.08,-2.08]],6.69,.98,7.91,6.75,8.07,.91,true)
  // Nine principal tie beams, shorter tiers, king posts, purlins and forked rafters.
  for(let j=0;j<9;j++){
    const x=(j-4)*.68,p=w.part('九梁 · 抬梁',[x*.22,3.65,0]),len=6.36-Math.max(0,Math.abs(j-4)-2)*.62
    w.box(p,mat.wood,[x,5.48,0],[.17,.235,len])
    for(const s of [-1,1]){
      w.box(p,mat.wood,[x,5.49,s*(len/2+.10)],[.083,.11,.23])
      w.box(p,mat.wood,[x,6.04,s*1.38],[.17,.91,.19])
      if(s===1)w.box(p,mat.wood,[x,6.55,0],[.16,.18,3.30])
      w.stick(p,mat.wood,[x,5.66,s*len*.45],[x,6.70,s*.22],.115,.13,geo.box)
    }
  }
  for(let tier=0;tier<3;tier++){
    const y=7.36+tier*.76,span=4.42-tier*.85
    for(let j=-1;j<=1;j++){
      const x=j*(span*.35),p=w.part('瓜柱与檩条',[x*.15,7.6+tier*.36,0])
      w.box(p,mat.wood,[x,y,0],[.17,.19,span])
      for(const s of [-1,1])w.box(p,mat.wood,[x,y+.36,s*span*.32],[.135,.60,.135])
      w.stick(p,mat.wood,[-span*.52,y+.69,x],[span*.52,y+.69,x],.105)
    }
  }
  const lamps:[number,number,number][]=[]
  for(let side=0;side<4;side++)for(const s of [-1,1]){
    const a=side*Math.PI/2,x=s*1.58*Math.cos(a)+4.05*Math.sin(a),z=-s*1.58*Math.sin(a)+4.05*Math.cos(a)
    lamps.push([x,5.25,z])
  }
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2+Math.PI/4;lamps.push([Math.sin(a)*3.15,7.92,Math.cos(a)*3.15])
  }
  for(const [x,y,z] of lamps){
    const p=w.part('六角宫灯',[x*.20,y>7?8.08:3.25,z*.20],[x,y,z])
    w.stick(p,mat.deepGold,[x,y,z],[x,y-.16,z],.015)
    w.put(p,geo.hex,mat.deepGold,[x,y-.17,z],[.173,.062,.173])
    w.put(p,lanternCap,mat.deepGold,[x,y-.179,z])
    w.put(p,lanternCap,mat.gilt,[x,y-.535,z],[.89,.8,.89],[Math.PI,0,0])
    w.put(p,geo.hex,mat.lamp,[x,y-.36,z],[.143,.325,.143])
    for(const yy of [-.23,-.49,-.54])w.put(p,geo.hex,mat.gilt,[x,y+yy,z],[.16,.035,.16])
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      w.stick(p,mat.lacquer,[x+.144*Math.sin(a),y-.19,z+.144*Math.cos(a)],[x+.144*Math.sin(a),y-.53,z+.144*Math.cos(a)],.015)
    }
    w.put(p,geo.sphere,mat.gilt,[x,y-.585,z],[.045,.051,.045])
    for(let j=0;j<7;j++){
      const a=j*2.4
      w.stick(p,j%3?mat.lacquer:mat.deepGold,[x,y-.59,z],[x+Math.cos(a)*.024,y-.76+.019*Math.sin(a),z+Math.sin(a)*.024],.008)
    }
  }
}
