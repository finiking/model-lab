import * as T from 'three'
import {alloy,batch,box,canvas,decal,group,mesh,panels,plate,poly,radiant,rng,rod,tube} from './surface'
import type {Mat,Mood,P,V} from './surface'

const top=(x:number)=>16-Math.abs(x)*.0455
const low=(x:number)=>-13.2+Math.abs(x)*.036
const circle=(x:number,z:number,r:number):P[]=>Array.from({length:64},(_,i)=>[x+r*Math.cos(i*Math.PI/32),z+r*Math.sin(i*Math.PI/32)])
const clam=(v:number)=>Math.min(1,Math.max(0,v))
function imprint(str:string,small:string,ink='#edf2f6',emblem=false){
  const c=canvas(1024,256)
  c.fillStyle=ink;c.textBaseline='middle'
  let x=20
  if(emblem){
    c.fillStyle='#d4382c'
    c.beginPath()
    for(const [a,b] of [[0,48],[82,76],[109,20],[136,76],[218,48],[149,116],[128,113],[108,209],[88,113],[68,116]])c.lineTo(a+6,b)
    c.closePath();c.fill()
    c.fillStyle='#f7b134';c.beginPath();c.moveTo(90,91);c.lineTo(140,91);c.lineTo(115,126);c.fill()
    x=258
  }
  c.fillStyle=ink;c.font='900 154px "Arial Black","PingFang SC",sans-serif'
  c.fillText(str,x,104,1000-x)
  c.font='bold 35px "Helvetica Neue",sans-serif';c.fillText(small,x+4,217,975-x)
  return c
}
function numberMark(ink:string,side=1){
  const c=canvas(640,400)
  c.fillStyle=ink;c.textBaseline='middle';c.font='italic 900 372px "Arial Black",sans-serif'
  c.fillText('01',12,200,584)
  c.fillRect(55,363,461,11)
  for(let i=0;i<3;i++) c.fillRect(533+i*24,363,12,11)
  return c
}
export function makeHull(root:T.Group,aniso:number) {
  const rnd=rng(225)
  const tex=panels(aniso)
  const skin=(color:number,metal=.79,rough=.83)=>new T.MeshStandardMaterial({...tex,color,metalness:metal,roughness:rough,normalScale:new T.Vector2(.68,.68),emissive:0xb2ddff,emissiveIntensity:.75,side:T.DoubleSide})
  const slate=skin(0x586370),steel=skin(0x86919d),ceramic=skin(0xcfd5dc,.63,.87),carbon=skin(0x262d36),dark=skin(0x3a424d)
  const thermal=new T.MeshStandardMaterial({...panels(aniso,true),color:0x434954,metalness:.66,roughness:.77,side:T.DoubleSide})
  const edge=alloy(0x19222b),trim=alloy(0x555f69),nickel=alloy(0xa7b5c2,.71,.39),black=alloy(0x080f17,.28),bronze=alloy(0x8d7461),gold=alloy(0xffad36,.42)
  const ice=radiant(0x89dfff,3.9),white=radiant(0xfff3ce,4.2),burn=radiant(0xff871f,3.7),red=radiant(0xff1705,4.8)
  const charge=radiant(0x22c7ff,1.25),signal=radiant(0xff9033,1.6)
  const glass=alloy(0x112530,.73,.4)
  glass.emissive.setHex(0x0a2429)
  const core=group(root,'Main spars'),upper=group(root,'Dorsal shell'),belly=group(root,'Heat shield')
  const bridge=group(root,'Command island'),reactor=group(root,'Fusion assembly')
  const pods=[group(root,'Port fairings'),group(root,'Starboard fairings')]
  const beacons:V[]=[], running:V[]=[],lamps:V[]=[]
  const guides=group(root,'Exploded projection lines')
  const guideMat=new T.LineDashedMaterial({color:0x7ad2ff,dashSize:3,gapSize:2,transparent:true,opacity:.5,depthWrite:false})
  const guideAmber=guideMat.clone();guideAmber.color.setHex(0xffb04b)
  const axis=(a:V,b:V,warm=false)=>{
    const g=new T.BufferGeometry().setFromPoints([new T.Vector3(...a),new T.Vector3(...b)])
    const line=new T.Line(g,warm?guideAmber:guideMat);line.computeLineDistances();guides.add(line)
    for(const q of [a,b])mesh(guides,new T.OctahedronGeometry(1.25),warm?burn:ice,q)
  }
  const exLift=61,exLower=84
  const zones:P[][]=[
    [[28,101],[49,91],[116,48],[134,34],[134,-87],[113,-99],[100,-96],[88,-107],[37,-107],[28,-102]],
    [[134,34],[147,24],[165,18],[165,-87],[156,-93],[142,-85],[134,-87]],
    [[165,18],[178,14],[233,-11],[233,-84],[218,-78],[176,-81],[165,-87]],
    [[233,-11],[247,-17],[267,-34],[279,-40],[279,-83],[260,-91],[233,-84]],
    [[279,-40],[331,-67],[342,-74],[342,-95],[315,-89],[279,-83]]
  ]
  const leading:P[]=[[28,101],[49,91],[116,48],[134,34],[147,24],[165,18],[178,14],[233,-11],[247,-17],[267,-34],[279,-40],[331,-67],[342,-74]]
  for(const s of [-1,1]){
    const side=s<0?0:1
    const pts=(a:P[]):P[]=>a.map(([x,z])=>[x*s,z])
    const armor=(m:Mat,ol:P[],rise:number=1,dep=1.2,b=.022)=>plate(upper,m,pts(ol),x=>top(x)+rise,dep,b,[],90,edge)
    const line=(m:Mat,x:number,z:number,x2:number,z2:number,y:number,width:number,h=.24,tgt=upper)=>{
      rod(tgt,m,[s*x,top(x)+y,z],[s*x2,top(x2)+y,z2],width,h)
    }
    const thermalLine=(m:Mat,x:number,z:number,x2:number,z2:number,w:number,y=.24)=>{
      rod(belly,m,[s*x,low(x)-y,z],[s*x2,low(x2)-y,z2],w,.32)
    }
    for(let i=0;i<zones.length;i++){
      const outline=pts(zones[i])
      const holes=i===0?[circle(s*88,12,29)]:i===2?[circle(s*199,-41,21)]:[]
      plate(upper,i===1||i===3?dark:slate,outline,top,i>3?1.3:2.35,0,holes,92,edge)
      plate(belly,thermal,outline,x=>low(x)+1.45,1.45,0,holes,36,edge)
      plate(core,carbon,outline,x=>top(x)*.45,Math.max(1.2,[9,6.6,4.8,3.4,1.5][i]),0,holes,72)
      // Faceted dark titanium perimeter belt and tapering chines.
      for(let j=0;j<outline.length;j++){
        const [x,z]=outline[j], [u,v]=outline[(j+1)%outline.length]
        if(x===u&&Math.abs(x)!==28&&Math.abs(x)!==342)continue
        const front=z+v>-115&&x!==u
        const dz=front?9.3:-1.75
        const ridge=(q:number,r:number):V=>[q,.1,r+(x===u?0:dz)]
        poly(core,front?slate:carbon,[[x,top(x)-1,z],[u,top(u)-1,v],ridge(u,v),ridge(x,z)])
        poly(core,carbon,[ridge(x,z),ridge(u,v),[u,low(u)+1,v],[x,low(x)+1,z]])
        if(x!==u){
          const len=Math.hypot(x-u,z-v)
          if(front){
            const strand=(a:number,p:number,k:number):V=>{
              const xx=x+(u-x)*a
              return [xx,(top(xx)-1)*(1-p)+k,z+(v-z)*a+dz*p+.13]
            }
            rod(core,nickel,strand(0,.78,.06),strand(1,.78,.06),.64,.43)
            rod(core,bronze,strand(0,.14,.2),strand(1,.14,.2),.89,.24)
            const count=Math.ceil(len/9)
            for(let j=0;j<count;j++){
              const f=j/count,g=(j+1)/count
              poly(core,j%5===1?steel:dark,[strand(f,.24,.1),strand(g-.005,.24,.1),strand(g-.005,.68,.1),strand(f,.68,.1)])
              rod(core,edge,strand(f,.14,.2),strand(f,.75,.2),.26,.29)
              if(j%2===0){
                rod(core,black,strand(f+.09/count,.6,.33),strand(g-.09/count,.6,.33),1.25,.61)
                rod(core,ice,strand(f+.18/count,.6,.71),strand(f+.36/count,.6,.71),.32,.21)
              }
            }
          }
          rod(core,edge,ridge(x,z),ridge(u,v),.72,1.3)
          for(let n=1;n<len/2.35;n++){
            const f=n*2.35/len, xx=x+(u-x)*f,zz=z+(v-z)*f+dz
            if(rnd()>.38){
              const q:V=[xx,.2,zz+(front?.38:-.38)]
              box(core,rnd()>.28?white:burn,q,[rnd()>.87?1.7:.44,.36,.32])
              if(rnd()>.7)running.push(q)
            }
          }
        }
      }
    }
    // Separately plated structural ribs, cable runs and service boxes below the dorsal shell.
    const spar=(x:number,z:number,u:number,w:number,offset:number,m:Mat,b:number,d:number)=>{
      const a=top(x)*.45+offset,c=top(u)*.45+offset
      rod(core,m,[x*s,a,z],[u*s,c,w],b,d)
    }
    for(const [a,b,c,d] of [[32,89,95,48],[95,48,151,12],[151,12,193,-7],[193,-7,235,-22],[235,-22,281,-51],[281,-51,328,-78],[43,-31,117,-38],[117,-38,171,-54],[48,-80,112,-81],[212,-68,281,-74]]){
      spar(a,b,c,d,1.1,edge,5.4,2.9)
      spar(a,b,c,d,2.7,trim,3.5,.76)
      for(const j of [-1,1]){
        spar(a,b+j,c,d+j,3.21,j<0?bronze:ice,.41,.32)
      }
      const n=Math.floor(Math.hypot(a-c,b-d)/7)
      for(let i=0;i<n;i++){
        const t=i/n,x=a+(c-a)*t,z=b+(d-b)*t
        box(core,i%3?dark:steel,[s*x,top(x)*.45+2.9,z],[1,1.65,6])
      }
    }
    for(const [a,b,n,step] of [[37,62,9,13],[65,-41,3,10],[120,15,7,12],[138,5,6,13],[153,-6,6,12],[167,-11,4,12],[228,-35,3,11],[246,-44,3,11],[261,-53,2,11],[282,-66,1,11]]){
      for(let i=0;i<n;i++){
        const x=s*a,z=b-step*i,q=top(a)*.45
        const h=1.2+rnd()*1.77
        box(core,black,[x,q+.3,z],[11,.77,10])
        box(core,slate,[x,q+h*.5+.35,z],[10,h,9])
        for(let j=0;j<4;j++)box(core,j===0?bronze:trim,[x+3-j*2,q+h+1,z],[.61,1.33,8])
        box(core,i%4?ice:burn,[x,q+h+.6,z+4.11],[4,.51,.44])
      }
    }
    for(const [a,b,r] of [[88,12,33],[199,-41,24]]){
      for(let i=0;i<36;i++){
        const angle=i*Math.PI/18,x=a*s+r*Math.cos(angle),z=b+r*Math.sin(angle)
        box(core,i%4?trim:bronze,[x,top(a)*.45+.82,z],[3.4,2.2,r*.145]).rotation.y=-angle
        if(i%3===0)box(core,ice,[x,top(a)*.45+2.15,z],[1.5,.5,1.5])
      }
    }
    // Multipiece leading edge, heat-treated nose strips and flush fasteners.
    for(let i=1;i<leading.length;i++){
      const [x,z]=leading[i-1],[u,v]=leading[i]
      const w=Math.min(8,(350-u)*.25)
      armor(i===2||i===7||i===11?ceramic:steel,[[x,z],[u,v],[u,v-w],[x,z-w]],.74,1.55,.014)
      line(bronze,x,z-.2,u,v-.2,.79,1.25)
      line(edge,x,z-w,u,v-w,.8,1.1)
      line(nickel,x,z-w+1.2,u,v-w+1.2,.9,.29)
      const count=Math.floor(Math.hypot(x-u,z-v)/7)
      for(let j=0;j<count;j++){
        const t=j/count,a=x+(u-x)*t,b=z+(v-z)*t
        line(trim,a,b,a,b-w,.86,.19)
        if(j%3===1)line(black,a,b-1,a,b-w+1,.98,.62)
      }
    }
    // Marbled, raised armor islands around the actual lift ducts.
    armor(steel,[[29,90],[48,82],[91,54],[76,48],[58,35],[48,7],[29,26]],1.32,2.2)
    armor(carbon,[[29,21],[51,1],[60,-15],[80,-29],[72,-74],[52,-96],[29,-95]],1.75,2)
    armor(slate,[[33,16],[50,-2],[59,-20],[65,-28],[65,-67],[48,-81],[32,-80]],3.32,2.4)
    armor(ceramic,[[34,88],[45,82],[46,58],[34,44]],2,1.4)
    armor(dark,[[82,48],[105,42],[126,27],[128,-35],[120,-44],[103,-21],[120,4],[119,21],[103,38]],1.3,1.75)
    armor(steel,[[80,-27],[99,-21],[116,-43],[121,-76],[108,-88],[86,-92],[72,-80],[75,-44]],1.6,1.9)
    armor(carbon,[[75,-45],[85,-36],[99,-34],[111,-49],[110,-83],[85,-88],[74,-77]],2.55,1.6)
    armor(steel,[[120,31],[133,23],[143,11],[148,-30],[144,-68],[132,-79],[123,-68]],1.45,1.85)
    armor(carbon,[[144,15],[162,7],[174,-7],[168,-33],[167,-64],[155,-79],[146,-72],[150,-17]],1.75,2.2)
    armor(ceramic,[[155,9],[164,5],[172,-4],[168,-11],[155,-4]],2.54,1)
    armor(steel,[[166,7],[196,-5],[220,-17],[216,-22],[199,-16],[181,-19],[171,-30],[174,-9]],.95)
    armor(dark,[[222,-19],[239,-23],[235,-65],[220,-73],[212,-66],[224,-49]],1.19)
    armor(steel,[[240,-23],[254,-31],[281,-47],[267,-64],[252,-76],[235,-68]],1.38,1.8)
    armor(ceramic,[[245,-29],[254,-34],[264,-41],[260,-70],[244,-65]],2,1.1)
    armor(dark,[[280,-50],[333,-73],[335,-88],[286,-80],[271,-70]],.85,1)
    armor(ceramic,[[314,-66],[323,-70],[325,-84],[316,-82]],1.38)
    // Finely spaced articulated flaps.
    for(const [x,z,u,v] of [[113,-98,132,-87],[136,-86,156,-92],[165,-85,196,-79],[197,-79,217,-78],[219,-78,260,-90],[261,-90,280,-82],[281,-82,314,-88],[315,-88,340,-94]]){
      const n=Math.ceil((u-x)/12)
      for(let j=0;j<n;j++){
        const a=x+(u-x)*j/n,b=z+(v-z)*j/n,d=(u-x)/n,l=(v-z)/n
        armor(j%2?dark:slate,[[a,b+10],[a+d-.4,b+l+10],[a+d-.4,b+l-2],[a,b-2]],.76,2,.045)
        line(edge,a,b+10,a+d,b+l+10,.94,1.32)
        line(nickel,a+.4,b+9,a+1,b,.93,.38)
        line(trim,a+2,b+10,a+d-2,b+l+10,1.33,.94,.73)
      }
    }
    for(const [x,z,l,w,h] of [[46,-42,44,12,3.5],[89,-61,34,16,2.7],[107,-61,27,5,2.7],[158,-38,44,10,1.94],[132,-41,18,7,1.64],[229,-41,26,5,1.51],[277,-60,13,5,1.7],[54,51,18,4,1.7]]){
      const q=top(x)+h
      box(upper,black,[s*x,q,z],[w,.5,l])
      for(let i=-1;i<=1;i+=2)line(nickel,x+i*w*.5,z-l*.5,x+i*w*.5,z+l*.5,h+.45,.62,.7)
      for(let j=0;j<l-1;j+=1.75){
        const o=box(upper,j%7===0?trim:edge,[s*x,q+.48,z+j-l/2+.5],[w-.6,.52,1.02])
        o.rotation.x=.42;o.rotation.z=-s*.0455
        if(j%7===0) box(upper,rnd()>.5?burn:ice,[s*x,q+.35,z+j-l/2+1.2],[w*.5,.12,.25])
      }
    }
    for(const [x,z,u,v,y] of [[31,94,31,-51,4],[54,68,78,52,1.7],[124,26,125,-30,1.8],[148,8,150,-61,2],[172,5,210,-12,1.3],[234,-28,232,-64,1.5],[267,-38,270,-63,1.6],[283,-54,313,-68,1.25]]){
      line(black,x,z,u,v,y,1.65,.56)
      line(nickel,x-.73,z,u-.73,v,y+.28,.2)
      const n=Math.floor(Math.hypot(x-u,z-v)/3)
      for(let j=0;j<n;j++){
        const t=j/n,xx=x+(u-x)*t,zz=z+(v-z)*t
        const pos:V=[s*xx,top(xx)+y+.45,zz]
        box(upper,j%5===0?burn:white,pos,[.54,.35,.75])
        if(j%4===0)lamps.push(pos)
      }
    }
    // Paired maintenance walkways and inspection badges.
    for(const [x,z,l,h] of [[37,32,85,3.7],[116,-54,35,2],[162,-48,30,2.4],[239,-50,30,2]]){
      for(let i=0;i<l;i+=3.8){
        line(gold,x,z-l/2+i,x,z-l/2+i+2.5,h,.33)
        if(i<l*.31)line(gold,x+1,z-l/2+i,x+3,z-l/2+i+1,h,.88)
      }
    }
    for(const [x,z,w,d,h] of [[42,-4,15,3.75,3.7],[42,65,14,3.5,2.4],[134,2,17,4.25,1.85],[202,-7,23,5.75,1.5],[288,-65,28,7,1.4]]){
      const c=imprint(x===42?'NTM-01':'鸾鸟  NTM','A E R O S P A C E   /   0 1')
      const o=decal(upper,c,[s*x,top(x)+h,z],w,d)
      o.rotation.order='ZXY';o.rotation.z=-s*.04547
      if(x===42||x===134)o.rotateZ(s*Math.PI*.5)
    }
    const st=decal(upper,numberMark('#f0f2f3'),[s*295,top(295)+1.4,-69],24,14)
    st.rotation.order='ZXY';st.rotation.z=-s*.04547
    const o=decal(upper,imprint('南天门计划','NANTIANMEN    /    LUANNIAO     01','#202733',true),[s*252,top(252)+2.22,-51],30,7.5)
    o.rotation.order='ZXY';o.rotation.z=-s*.04547;o.rotateZ(s*Math.PI*.5)
    for(const [x,z] of [[339,-81],[267,-37],[30,91],[122,-81]]){
      const p:V=[s*x,top(x)+2.3,z]
      tube(upper,edge,p,1,1.7,1.1)
      p[1]+=.85
      tube(upper,red,p,.52,.8,.81);beacons.push(p)
    }
    // Thermal blankets are retained by thin channels on the inner face.
    for(const [x,z,u,v] of [[35,82,110,37],[110,37,165,6],[165,6,247,-28],[247,-28,329,-78],[36,-83,120,-83],[120,-73,212,-71],[212,-71,311,-77],[49,44,48,-78],[128,24,133,-76],[162,-2,164,-72],[230,-28,230,-73],[270,-47,274,-72]]){
      for(const k of [-1,1]){
        rod(belly,edge,[s*x,low(x)+2,z+2*k],[s*u,low(u)+2,v+2*k],1.5,1.8)
        rod(belly,k>0?trim:bronze,[s*x,low(x)+3,z+2*k],[s*u,low(u)+3,v+2*k],.64,.55)
      }
    }
    for(const [a,b,r] of [[88,12,31],[199,-41,23]]){
      for(let i=0;i<40;i++){
        const ang=Math.PI*i/20,x=a+r*Math.cos(ang),z=b+r*Math.sin(ang)
        box(belly,i%5===0?nickel:edge,[x*s,low(x)+1.95,z],[3,1.85,.152*r]).rotation.y=-s*ang
        if(i%5===0)box(belly,burn,[x*s,low(x)+3,z],[1,.55,1])
      }
    }
    // Lower skin, drop-bay hatches and inset maneuvering ports.
    for(const [x,z,w,l] of [[49,7,22,86],[116,-46,21,58],[153,-12,17,48],[246,-53,12,29]]){
      const shape:P[]=[[x-w/2,z-l/2+5],[x-w/2+5,z-l/2],[x+w/2,z-l/2],[x+w/2,z+l/2-6],[x+w/2-5,z+l/2],[x-w/2,z+l/2]]
      plate(belly,carbon,pts(shape),q=>low(q)+.3,1.4,0,[],72,edge)
      for(const k of [-1,1]){
        const a=x+k*w*.23
        const tile=box(belly,dark,[s*a,low(a)-1.26,z],[w*.43,.72,l-11])
        tile.rotation.z=s*.036
        thermalLine(nickel,a,z-l*.32,a,z+l*.32,.32,1.8)
        for(let i=-1;i<=1;i+=2)thermalLine(burn,a-1,z+i*l*.35,a+1,z+i*l*.35,.56,1.9)
      }
    }
    for(const [x,z] of [[47,58],[67,-70],[137,-32],[162,-64],[272,-61]]){
      const p:V=[s*x,low(x)-1,z]
      tube(belly,nickel,p,5.3,4.3,2.3,8);tube(belly,black,[p[0],p[1]-1.4,z],4,3.7,.8,8)
      tube(belly,ice,[p[0],p[1]-1.92,z],2.8,2.55,.55,12)
    }
    for(let i=1;i<leading.length;i++){
      const [a,b]=leading[i-1],[x,z]=leading[i]
      thermalLine(steel,a,b-3,x,z-3,4)
      thermalLine(edge,a,b-7,x,z-7,1.8)
      thermalLine(white,a,b-7,(a+x)*.5,(b+z)*.5-7,.42,.62)
    }
    // Close the outboard chine and the narrow gap at the extreme wingtip.
    poly(core,dark,[[s*342,top(342),-74],[s*342,.1,-64.7],[s*342,low(342),-74]])
    poly(core,dark,[[s*342,top(342),-95],[s*342,.1,-96.75],[s*342,low(342),-95]])
    axis([88*s,-57,12],[88*s,98,12]);axis([199*s,-54,-41],[199*s,92,-41],true)
    axis([275*s,-55,-56],[275*s,58,-56])
    axis([30*s,-48,68],[30*s,71,68],true)
  }
  // Pierced bow launch apron.
  const nose:P[]=[[-28,103],[-28,99],[28,99],[28,103],[13,124],[0,130],[-13,124]]
  plate(core,dark,nose,6.84,9,.016,[],59,carbon)
  plate(belly,thermal,nose,-2,4,.025,[],35)
  for(const s of [-1,1]){
    const f=(a:P[]):P[]=>a.map(([x,z])=>[s*x,z])
    plate(core,carbon,f([[28,100],[35,94],[27,108],[13,125],[18,114]]),7.3,8,.09)
    for(const x of [7.9,14.1]){
      const l=x<10?24:19
      box(core,black,[s*x,6.88,100+l/2],[1.25,.15,l])
      box(core,ice,[s*x,7,100+l/2],[.31,.12,l])
      for(let i=0;i<l;i+=2)box(core,burn,[s*(x+.57),7,100+i],[.27,.12,.8])
    }
    for(const x of [.7,21])box(core,x>1?nickel:gold,[s*x,7,x>1?105:114],[.4,.2,x>1?10:27])
    for(let i=0;i<4;i++)rod(core,ceramic,[s*8.9,7,109+i*2.3],[s*11,7,110.5+i*2.3],.52,.24)
    for(let i=0;i<4;i++)rod(core,ceramic,[s*13.1,7,109+i*2.3],[s*11,7,110.5+i*2.3],.52,.24)
    // Recessed bow signal arrays wrap over the converging launch chines.
    const chine=(x:number,y:number,z:number):V=>[s*x,y,z]
    for(const [a,b,c,d] of [[0,130,13,124],[13,124,28,103],[28,103,28,101]]){
      const f1=chine(a,6.9,b),f2=chine(c,6.9,d),q1=chine(a,1,b+1.8),q2=chine(c,1,d+1.8)
      poly(core,steel,[f1,f2,q2,q1])
      rod(core,trim,f1,f2,.73,.69);rod(core,black,q1,q2,1,1.2)
      for(let j=0;j<6;j++){
        const x=a+(c-a)*j/6,z=b+(d-b)*j/6
        rod(core,j===0?burn:ice,chine(x,1,z+2.42),chine(x+(c-a)*.075,1,z+(d-b)*.075+2.42),.52,.54)
      }
    }
    poly(core,dark,[chine(28,14.1,101),chine(28,.1,110.3),chine(23,3.8,114),chine(22,7.8,108)])
    poly(core,steel,[chine(28,14.1,101),chine(22,7.8,108),chine(22,7.8,102),chine(28,14.1,96)])
    rod(core,white,chine(28,14.3,101),chine(22,7.9,108),.54)
    const tip:V=[s*22,6.5,112]
    box(core,red,tip,[1,1,1]);running.push(tip)
    // Tall canted fins built from separate swept composite sections.
    const coord=(x:number,y:number,z:number):V=>[s*(91+x+.43*(y-13)),y,z]
    for(const k of [-1,1]){
      const p=(y:number,z:number,d=1)=>coord(k*(4.6-y*.052)*d,y,z)
      poly(upper,dark,[p(11,-37),p(66,-85),p(64,-107),p(11,-93)])
      poly(upper,steel,[p(14,-42,1.04),p(59,-81,1.04),p(56,-98,1.04),p(20,-89,1.04)])
      poly(upper,slate,[p(22,-56,1.08),p(54,-83,1.08),p(52,-99,1.08),p(24,-90,1.08)])
      poly(upper,carbon,[p(16,-89,1.08),p(62,-102,1.08),p(64,-107,1.08),p(14,-94,1.08)])
      poly(upper,ceramic,[p(57,-78,1.07),p(64,-84,1.07),p(63,-106,1.07),p(56,-100,1.07)])
      rod(upper,gold,p(55,-78,1.11),p(54,-101,1.11),.88,.85)
      rod(upper,nickel,p(11,-37),p(66,-85),.94)
      const mark=decal(upper,numberMark('#f5f6f4'),p(41,-83,1.16),18,12)
      mark.rotation.order='ZXY';mark.rotation.set(0,s*k*Math.PI/2,-s*.406)
    }
    for(const [y,z,a,b] of [[11,-37,66,-85],[66,-85,64,-107],[64,-107,11,-93]]){
      poly(upper,slate,[coord(4.6-y*.052,y,z),coord(y*.052-4.6,y,z),coord(a*.052-4.6,a,b),coord(4.6-a*.052,a,b)])
    }
    const finTip=coord(0,66,-87)
    tube(upper,red,finTip,.87,1,.95);beacons.push(finTip)
    rod(upper,white,coord(0,65,-88),coord(0,64.6,-96),1.13)
    // External armored dorsal silhouettes, nonfunctional display geometry.
    for(const [x,z,k] of [[54,26,1],[130,-19,.866]]){
      const q=group(pods[s<0?0:1]);q.position.set(s*x,top(x)+1.08,z);q.scale.setScalar(k);q.rotation.y=s*(x<100?.074:.175)
      tube(q,carbon,[0,1,0],9.8,11.4,3,12)
      tube(q,nickel,[0,2.65,0],9,9.75,.7,12)
      tube(q,black,[0,3.23,0],8.5,9,.75,12)
      tube(q,signal,[0,3.58,0],8.5,8.5,.32,12)
      plate(q,slate,[[-8,-6],[-6,-10],[6,-10],[8,-6],[8,5],[5,9],[-5,9],[-8,5]],10,6.3,.29,[],40,carbon)
      plate(q,steel,[[-4,-6],[4,-6],[4,2],[1,5],[-4,4]],10.76,1.2,.1)
      for(const t of [-1,1]){
        const hub=tube(q,trim,[7*t,6.3,2],3.1,3.1,2,10);hub.rotation.z=Math.PI/2
        box(q,dark,[t*3.45,7.73,10],[4,4.05,12]).rotation.x=-.115
        box(q,edge,[t*3.45,8.75,20],[2.36,2.5,16]).rotation.x=-.115
        box(q,nickel,[t*3.45,9.33,25],[2.6,2.72,3.8]).rotation.x=-.115
        box(q,charge,[t*3.45,10.38,19.2],[.76,.32,8]).rotation.x=-.115
        box(q,signal,[t*3.45,9.54,26.96],[1.32,.78,.21]).rotation.x=-.115
        box(q,charge,[t*4.93,10.12,-.85],[.71,.28,7.3])
        box(q,signal,[t*5.14,10.02,4.54],[.73,.38,1.81])
        for(let i=0;i<5;i++)box(q,trim,[t*3.45,9.71+.12*i,9+i*1.31],[4.2,.92,.52])
      }
      batch(q)
      axis([s*x,top(x),z],[s*(x+59),top(x)+120,z+18])
    }
  }
  // Faceted command island built up in tiers, with individually divided observation lights.
  const aft:P[]=[[-28,-52],[28,-52],[36,-89],[23,-112],[-23,-112],[-36,-89]]
  plate(core,carbon,aft,11.3,21,.03,[],67,edge)
  plate(upper,slate,aft,16,5,.08,[],88,carbon)
  // Recessed aft radiator, armored fairings and a row of docking lights.
  box(core,edge,[0,1,-111.58],[43,17,2.5])
  for(const s of [-1,1]){
    box(core,trim,[s*21.3,1,-113.19],[1.64,16.9,1.45])
    for(let j=0;j<4;j++){
      const x=s*(3.34+j*4.88)
      box(core,black,[x,.6,-113],[4.53,11.25,.99])
      for(let k=0;k<7;k++){
        box(core,k%2?dark:trim,[x,4.7-k*1.39,-113.72],[4.13,.52,1.1]).rotation.x=-.39
      }
      box(core,j%2?burn:ice,[x,7.45,-113.16],[3.52,.58,.87])
      box(core,nickel,[x,-6.45,-113.47],[4.58,1.1,1.52])
    }
    for(let j=0;j<7;j++){
      box(belly,edge,[s*(4+j*2.4),-14.46,-93],[2,.93,15.22])
      box(belly,j%3?trim:bronze,[s*(4+j*2.4),-15.3,-93],[1.2,1.06,14])
    }
  }
  plate(bridge,dark,[[-17,-51],[17,-51],[28,-66],[23,-98],[16,-105],[-16,-105],[-23,-98],[-28,-66]],23,8,.14,[],62)
  plate(bridge,steel,[[-13,-54],[13,-54],[24,-68],[20,-92],[-20,-92],[-24,-68]],29.5,7.5,.22,[],64,carbon)
  const canopy:P[]=[[-13,-55],[13,-55],[21,-65],[16,-87],[-16,-87],[-21,-65]]
  plate(bridge,glass,canopy,34.2,5.5,-.045,[],68)
  plate(bridge,slate,canopy,37.1,3.2,.09,[],52,edge)
  for(let i=0;i<canopy.length;i++){
    const [x,z]=canopy[i],[a,b]=canopy[(i+1)%canopy.length]
    const k=Math.ceil(Math.hypot(a-x,b-z)/3.45)
    const at=(t:number,y:number):V=>[(x+(a-x)*t)*1.044,y,(z+(b-z)*t+69)*1.044-69]
    for(let j=0;j<k;j++){
      rod(bridge,edge,at(j/k,29.1),at(j/k,34.35),.52)
      rod(bridge,rnd()>.33?burn:ice,at((j+.11)/k,30.3),at((j+.83)/k,30.3),.25,.49)
      rod(bridge,rnd()>.56?burn:ice,at((j+.24)/k,32.6),at((j+.77)/k,32.6),.22,.29)
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<7;i++)box(bridge,white,[s*(i*1.71+1.22),25.1,-54.12],[1.11,.47,.53])
    for(let i=0;i<4;i++){
      const x=s*(13.7+i*1.51)
      box(bridge,edge,[x,38,-72],[1.27,1.9,7.2])
      box(bridge,nickel,[x,39,-72],[.79,.32,6.94])
    }
    const mast:V=[s*14,46,-82]
    tube(bridge,trim,mast,.185,.56,20)
    box(bridge,red,[s*14,56,-82],[.7,.7,.7])
    for(let j=0;j<4;j++)box(bridge,edge,[s*14,43+j*2,-82],[4-j*.86,.38,.49])
  }
  plate(bridge,carbon,[[-10,-67],[10,-67],[11,-90],[-11,-90]],44,7,.31)
  box(bridge,trim,[0,41.3,-68.15],[11,4,.67]).rotation.x=-.23
  for(let j=0;j<14;j++)box(bridge,edge,[-5.2+.8*j,41.3,-67.77],[.36,3.64,.32]).rotation.x=-.23
  tube(bridge,slate,[0,47,-79],3.8,6.75,7,8)
  tube(bridge,steel,[0,52.5,-79],2.7,3.8,5,8)
  tube(bridge,nickel,[0,59,-79],.33,.71,10)
  box(bridge,red,[0,64,-79],[1.1,1,1.1])
  axis([0,16,-80],[0,111,-80],true)
  // Aft service hatch, markings and bridge apron visible from the catapult.
  const tag=decal(core,imprint('NTM-01 鸾鸟','南 天 门 计 划   /   空 天 载 机 平 台','#dde5ed',true),[0,12.7,-51.85],18.6,4.65)
  tag.rotation.set(0,0,0)
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const z=-51.46,x=s*(12.1+j*1.46)
      box(core,edge,[x,12,z],[1.22,6.7,.8])
      box(core,trim,[x,12,z+.4],[.77,6,.26])
      box(core,burn,[x,14.2,z+.61],[.34,.7,.19])
    }
    for(let j=0;j<7;j++){
      box(bridge,edge,[s*(2+j*1.63),19.4,-52.09],[1.31,2.5,.81])
      box(bridge,nickel,[s*(2+j*1.63),19.45,-51.6],[.86,.21,.23])
      box(bridge,ice,[s*(2+j*1.63),19.05,-51.62],[1,.15,.22])
    }
    rod(bridge,slate,[s*9.4,37,-74],[s*6.7,47,-81],1.42,1.57)
    rod(bridge,edge,[s*6.7,46.3,-81],[s*8.55,50.7,-85],.6)
    rod(bridge,trim,[s*8.5,50.7,-85],[s*8.5,51.2,-92],.85)
    for(let i=0;i<11;i++){
      const a=.51*i
      rod(bridge,i%3===0?nickel:edge,[s*(14.6+a),24,-63-a],[s*(15.45+a),28.5,-64-a],.32)
    }
  }
  const shipName=decal(bridge,imprint('NTM-01 鸾鸟','空 天 载 机 平 台    /    L U A N N I A O'),[0,37.26,-61],22,5.5)
  shipName.renderOrder=2
  // Hex-ceramic lower fuselage rails, thermal covers and belly insignia.
  plate(belly,thermal,[[-28,100],[28,100],[28,-104],[18,-112],[-18,-112],[-28,-104]],-9.83,4.35,.01,[],47)
  plate(belly,carbon,[[-19,72],[19,72],[24,-53],[15,-87],[-15,-87],[-24,-53]],-13.9,2.95,.08)
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const z=58-i*22
      box(belly,thermal,[s*9.53,-17,z],[17.5,1.28,21])
      box(belly,nickel,[s*17.5,-17.88,z],[.57,.56,18])
      box(belly,burn,[s*18.75,-17.86,z],[.6,.52,6])
    }
  }
  const mark=decal(belly,imprint('南天门计划','N T M - 0 1     /     A E R O S P A C E','#f6f4ee',true),[0,-18.01,6],81,20)
  mark.rotation.set(Math.PI/2,0,Math.PI/2)
  // Exploded toroidal magnetic confinement assembly.
  const plasma=radiant(0x08bcff,2),hot=radiant(0xff9121,2.25),coilLight=radiant(0x229ee7,1.96)
  const torus=(mat:Mat,r:number,b:number,y:number)=>{
    const o=mesh(reactor,new T.TorusGeometry(r,b,12,96),mat,[0,y,27]);o.rotation.x=Math.PI*.5
  }
  torus(black,34,6.1,0);torus(plasma,25.5,3.66,0)
  for(const i of [-1,1]){
    torus(coilLight,27,1,4.2*i);torus(trim,32,1.55,5.05*i);torus(hot,31,.72,6.66*i)
  }
  tube(reactor,carbon,[0,0,27],14,14,16,18)
  tube(reactor,plasma,[0,0,27],14.6,14.6,6,18)
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    for(const [r,y,w,h,d,m] of [[34,0,4,15,9,slate],[34,8,3.6,1,6,nickel],[37,0,2,13,5,bronze],[39.9,0,1.42,8,.75,coilLight],[21,0,1.8,3,14,hot],[14,0,1.5,16,2,dark]] as const){
      box(reactor,m,[Math.sin(a)*r,y,27+Math.cos(a)*r],[w,h,d]).rotation.y=a
    }
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    for(const k of [-1,1]){
      const at=(r:number,h:number):V=>[r*Math.sin(a),h*k,27+r*Math.cos(a)]
      rod(reactor,edge,at(17,5.8),at(30,8.6),2.6,1.7)
      rod(reactor,nickel,at(19,7.7),at(30,9.8),1.22,1.13)
      rod(reactor,hot,at(21,8.9),at(25,9.7),.59,.68)
    }
  }
  torus(coilLight,11,1.12,8.8)
  torus(nickel,12.8,.82,8.6)
  tube(reactor,black,[0,8.7,27],9.7,10,.72,18)
  tube(reactor,plasma,[0,9.5,27],5.7,6,.99,18)
  axis([0,-80,27],[0,22,27])
  for(const g of [upper,core,belly,bridge,reactor])batch(g)
  const sprites=(ps:V[],tgt:T.Group,col:number,b:number)=>{
    const geo=new T.BufferGeometry().setFromPoints(ps.map(p=>new T.Vector3(...p)))
    const mat=new T.ShaderMaterial({uniforms:{ink:{value:new T.Color(col)},sz:{value:b},pulse:{value:1}},
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:'uniform float sz;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(sz*1350./max(1.,-p.z),3.,90.);}',
      fragmentShader:'uniform vec3 ink;uniform float pulse;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(ink*pulse*(3.*exp(-r*r*290.)+.65*exp(-r*r*23.)),1.);}'})
    const points=new T.Points(geo,mat);points.renderOrder=8;tgt.add(points);return mat
  }
  const strobes=sprites(beacons,upper,0xff2810,17)
  sprites(running,core,0xffba64,6);sprites(lamps,upper,0x91dcff,8)
  const glow=sprites([[0,0,27]],reactor,0x079bfa,77)
  const shieldMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float clock;
      void main(){
        vec2 p=v*vec2(57.,11.);
        vec2 h=vec2(1.73205,1.);
        vec2 a=mod(p,h)-h*.5,b=mod(p-h*.5,h)-h*.5;
        vec2 d=abs(dot(a,a)<dot(b,b)?a:b);
        float e=max(dot(d,vec2(.866025,.5)),d.y);
        float fade=sin(v.y*3.14159)*smoothstep(.0,.1,1.-abs(v.x*2.-1.));
        float pulse=.5+.5*cos(36.*abs(v.x-.5)-clock*2.+v.y*2.);
        float light=.035+.09*pulse+smoothstep(.436,.5,e)*(.21+.38*pulse);
        gl_FragColor=vec4(vec3(.08,.62,1.)*fade*light,.81);
      }`})
  const grid=new T.PlaneGeometry(1,1,128,32)
  for(let i=0;i<grid.attributes.position.count;i++){
    const x=(grid.attributes.uv.getX(i)-.5)*704,a=(grid.attributes.uv.getY(i)-.5)*Math.PI
    const z=126-Math.abs(x)*.6+28*Math.cos(a)
    grid.attributes.position.setXYZ(i,x,29*Math.sin(a),z)
  }
  const shield=mesh(root,grid,shieldMaterial);shield.renderOrder=9
  return (t:number,e:number,m:Mood)=>{
    upper.position.y=exLift*e;belly.position.y=-exLower*e;bridge.position.y=e*82
    reactor.position.set(0,-3-e*39,53*e);reactor.rotation.x=e*.41;reactor.visible=e>.13
    pods.forEach((p,i)=>p.position.set((i?59:-59)*e,120*e,e*18))
    guides.visible=e>.14;guides.scale.y=e;guideMat.opacity=.57*e;guideAmber.opacity=.67*e
    const flash=clam((Math.cos(t*4.2)-.79)*6)+.6*clam((Math.cos(t*4.2-1.25)-.9)*9)
    strobes.uniforms.pulse.value=.38+flash*3.25
    glow.uniforms.pulse.value= .28+.25*Math.sin(2*t)
    plasma.color.setHex(0x04b1ff).multiplyScalar(1.87+.43*Math.sin(3*t))
    red.color.setHex(0xff1f08).multiplyScalar((m==='combat'?6:2.4)+flash*4)
    burn.color.setHex(m==='combat'?0xff410e:0xff971c).multiplyScalar(m==='combat'?4.62:3.15)
    charge.color.setHex(0x20bdff).multiplyScalar(m==='combat'?6.3+1.4*Math.sin(t*3.4):.89)
    signal.color.setHex(0xff7719).multiplyScalar(m==='combat'?4.5+Math.sin(t*3.4):.91)
    shield.visible=m==='combat'&&e<.35;shieldMaterial.uniforms.clock.value=t
  }
}
