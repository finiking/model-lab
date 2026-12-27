import * as T from 'three'
import {TAU,group,lathe,section,ring,cyl,bolts,ball,flange,rod,pipe,box,onPath,place,beam,v,radial,type P} from './geometry'
import {buildPump,buildPreburner,buildInjector,buildChamber,buildBell,buildGimbal,bellProfile} from './machinery'
import type {Palette} from './materials'

export interface FlowRoute {curve:T.CatmullRomCurve3;parent:T.Group;kind:number;reverse:boolean}
export interface Anchor {label:string;english:string;target:T.Object3D;point:P;color:string}
export function makeEngine(scene:T.Scene,m:Palette){
  const pivot=group(scene,'thrust vector pivot',[0,2.57,0]),root=group(pivot,'powerhead datum',[0,-2.57,0])
  const motions:{g:T.Group;rest:T.Vector3;travel:T.Vector3}[]=[], wheels:T.Group[]=[],turbines:T.Group[]=[],routes:FlowRoute[]=[]
  function part(name:string,at:P,delta:P){
    const g=group(root,name,at);motions.push({g,rest:v(at),travel:v(delta)});return g
  }
  function traced(g:T.Group,ps:P[],radius:number,kind:number,reverse=false,material?:T.Material){
    const mat=material??[m.lox,m.fuel,m.bronze][kind]
    const c=pipe(g,ps,radius,mat,50,14)
    const pts:P[]=ps.map(([x,y,z])=>[x,y,z+radius*.96])
    const trace=new T.CatmullRomCurve3(pts.map(v),false,'centripetal')
    routes.push({curve:trace,parent:g,kind,reverse})
    for(const t of [.047,.102,.86,.925]){
      onPath(g,c,t,radius*1.22,radius*.42,m.bright)
      if(t===.102||t===.86)onPath(g,c,t+.014,radius*1.18,radius*.19,[m.blueTag,m.greenTag,m.gold][kind])
    }
    return c
  }
  function braid(g:T.Group,pts:P[],r:number){
    const c=pipe(g,pts,r,m.dark,38,10),n=85,frames=c.computeFrenetFrames(n,false)
    for(const dir of [-1,1])for(const offset of [0,Math.PI]){
      const wire:T.Vector3[]=[]
      for(let i=0;i<=n;i++){
        const f=i/n,a=f*TAU*12*dir+offset
        wire.push(c.getPointAt(f).addScaledVector(frames.normals[i],r*Math.cos(a)).addScaledVector(frames.binormals[i],r*Math.sin(a)))
      }
      place(g,new T.TubeGeometry(new T.CatmullRomCurve3(wire),n,.0047,4,false),dir<0?m.bright:m.machined)
    }
    for(const t of [.035,.955])onPath(g,c,t,r*1.42,.069,m.metal,6)
  }
  const gimbal=part('thrust bearing and yoke',[0,2.67,0],[0,.61,0])
  buildGimbal(gimbal,m)
  const pumps:T.Group[]=[],burners:T.Group[]=[]
  const common=group(root,'interstage supply and return plumbing')
  for(const s of [-1,1]){
    const fuel=s>0,tag=fuel?m.greenTag:m.blueTag
    const pump=part(fuel?'methane turbopump':'oxygen turbopump',[s*1.03,1.38,.095],[s*.84,-.05,.05])
    pump.rotation.y=s*.09
    const {wheel,turbine}=buildPump(pump,m,s);wheels.push(wheel);turbines.push(turbine);pumps.push(pump)
    const pre=part(fuel?'fuel rich preburner':'oxygen rich preburner',[s*.70,2.05,-.13],[s*.40,.28,0])
    buildPreburner(pre,m,s);burners.push(pre)
    const intake=group(pump,'cryogenic inlet and split coupling')
    const suction=traced(intake,[[s*.29,.12,-.13],[s*.50,.06,-.18],[s*.64,.16,-.24],[s*.63,.57,-.30],[s*.63,.74,-.40],[s*.58,.76,-.70]],.139,fuel?1:0,false,fuel?m.fuel:m.ice)
    for(const t of [.22,.39,.66,.77])onPath(intake,suction,t,.144,.040,m.dark)
    const valve=group(pump,'cryogenic check valve')
    rod(valve,[s*.60,.42,-.29],[s*.74,.42,-.29],.081,m.metal,8)
    box(valve,[.13,.14,.16],[s*.78,.42,-.29],m.dark,.021)
    box(valve,[.026,.079,.105],[s*.85,.42,-.29],tag,.009)
    const instr=group(pre,'preburner injection hardlines')
    traced(instr,[[s*.04,.28,-.03],[s*.10,.43,.04],[s*.32,.47,.04],[s*.42,.34,-.11],[s*.43,.04,-.13]],.048,fuel?1:0,true)
    const transfer=group(common,'insulated hot gas transfer elbow')
    const duct=traced(transfer,[[s*.80,1.97,-.18],[s*1.01,1.79,-.22],[s*1.03,1.36,-.24],[s*.98,1.13,-.24],[s*.78,.99,-.31],[s*.48,.99,-.36],[s*.37,.93,-.29]],.151,2,false,m.machined)
    for(const t of [.19,.23,.28,.32,.64,.69,.74])onPath(transfer,duct,t,.157,.026,m.dark)
    const outlet=group(common,'turbine discharge bellows')
    const out=traced(outlet,[[s*.98,1.22,.01],[s*1.08,1.00,.07],[s*1.02,.75,.10],[s*.80,.70,.02],[s*.56,.79,-.20]],.102,2,false,m.metal)
    for(let i=0;i<7;i++)onPath(outlet,out,.38+.026*i,.112,.016,m.machined)
    const loom=group(common,'braided sensor loom')
    braid(loom,[[s*1.01,1.82,-.04],[s*1.21,2.08,-.06],[s*1.27,2.33,-.10],[s*1.10,2.44,-.19],[s*.74,2.38,-.16]],.027)
    for(let j=0;j<3;j++){
      const off=j*.036
      pipe(loom,[[s*(1.33+off),1.55,-.12],[s*(1.44+off),1.31,.018],[s*(1.42+off),.90,.01],[s*(1.21+off),.71,-.12],[s*(.87+off),.67,-.30]],.012,j===2?m.bronze:m.bright,32,7)
    }
    const support=group(common,'splayed thrust struts')
    beam(support,[s*.30,2.55,-.25],[s*.52,.93,-.31],.101,.102,m.machined)
    beam(support,[s*.30,2.49,.19],[s*.44,1.08,.00],.065,.060,m.metal)
    for(const yy of [1.27,1.77,2.25])cyl(support,.074,.059,[s*(.50-(yy-1)*.13),yy,-.31],m.black,8)
  }
  const head=group(common,'sectioned injector inlet plenum',[0,.93,-.245])
  section(head,[[.015,.515],[.070,.525],[.16,.46],[.235,.35],[.268,.22]],.047,m.metal,m.bronze,m.gold,.75,Math.PI*1.26)
  flange(head,.538,.055,m.dark,.038,.47,.75,Math.PI*1.26)
  bolts(head,.508,.080,12,.022,m.bright,.75,Math.PI*1.26)
  const spine=group(common,'thrust socket and fork')
  lathe(spine,[[2.12,.157],[2.16,.205],[2.20,.201],[2.28,.241],[2.38,.258],[2.47,.255]],m.machined)
  for(const y of [2.14,2.22,2.43])flange(spine,y>2.3?.29:.227,y,m.bright,.033)
  for(const s of [-1,1]){
    const inlet=group(common,'turbine-to-injector transfer trunk')
    const duct=traced(inlet,[[s*.80,1.40,-.16],[s*.61,1.45,-.125],[s*.48,1.60,-.13],[s*.32,1.65,-.15],[s*.185,1.52,-.17],[s*.185,1.26,-.20],[s*.18,1.17,-.25]],.115,2,false,m.machined)
    for(const t of [.17,.65,.685,.72,.755,.79,.875])onPath(inlet,duct,t,t>.64&&t<.81?.121:.143,t>.64&&t<.81?.015:.039,t>.64&&t<.81?m.dark:m.bright)
    const chamberFeed=group(common,'preburner turbine inlet duct')
    const supply=traced(chamberFeed,[[s*.59,2.12,-.16],[s*.45,2.09,-.09],[s*.345,1.99,-.045],[s*.345,1.83,-.035],[s*.44,1.73,-.07],[s*.745,1.68,-.14]],.093,2,false,m.bronze)
    for(const t of [.12,.42,.46,.50,.72,.795])onPath(chamberFeed,supply,t,.106,.024,t<.2||t>.7?m.bright:m.gold)
    const feeder=group(common,'plenum pilot lines and insulated cables')
    for(let j=0;j<3;j++){
      const dx=.033*j
      pipe(feeder,[[s*(.47+dx),2.32,-.24],[s*(.34+dx),2.17,-.19],[s*(.205+dx),2.06,-.12],[s*(.165+dx),1.85,-.095],[s*(.08+dx),1.72,-.11],[s*(.075+dx),1.38,-.14]],.0115,j===1?m.bronze:m.bright,37,7)
    }
    braid(feeder,[[s*.36,2.33,-.33],[s*.17,2.24,-.29],[s*.07,2.05,-.26],[s*.095,1.87,-.29],[s*.29,1.72,-.34]],.027)
    beam(spine,[s*.121,2.18,-.13],[s*.35,1.23,-.29],.071,.096,m.dark)
  }
  const block=group(common,'digital valve position sensor',[.43,1.95,.015])
  box(block,[.19,.17,.13],[0,0,0],m.dark,.021)
  box(block,[.145,.112,.01],[0,.001,.070],m.machined,.009)
  for(const x of [-.052,.052])for(const y of [-.038,.038])rod(block,[x,y,.074],[x,y,.082],.009,m.bright,6)
  rod(block,[0,.071,0],[0,.125,0],.035,m.gold,6)
  const branch=group(common,'preburner crossfeed pipes')
  for(const s of [-1,1])traced(branch,[[s*1.08,1.54,-.29],[s*1.17,1.86,-.40],[s*.94,2.28,-.48],[s*.64,2.43,-.51],[-s*.14,2.36,-.55],[-s*.56,2.17,-.35]],.044,s<0?0:1)
  const injector=part('coaxial injector plate',[0,.91,0],[0,.19,.53]);buildInjector(injector,m)
  const chamber=part('removable copper chamber liner',[0,0,0],[-.13,-.59,.09]);buildChamber(chamber,m)
  const bell=part('regenerative bell nozzle',[0,0,0],[.03,-1.02,-.04]);buildBell(bell,m)
  const coolant=group(bell,'skirt supply and regenerative return galleries')
  for(const [idx,ang] of [1.40,1.69,-1.51].entries()){
    const profile=bellProfile.filter((_,i)=>i%5===0||i===38)
    const pts:P[]=profile.map(([y,r])=>radial(r+.087,ang,y))
    const c=traced(coolant,pts,.042,1,idx===0,idx===0?m.fuel:m.metal)
    for(let j=1;j<=3;j++)onPath(coolant,c,j*.24,.056,.037,m.bright)
  }
  const feed=group(common,'regenerative inlet and outlet risers')
  for(const s of [-1,1]){
    const curve=traced(feed,[[s*.39,-.22,-.01],[s*.47,.03,.025],[s*.68,.25,-.006],[s*.71,.57,-.01],[s*.84,.82,-.11],[s*1.01,1.16,-.11]],.059,1,s>0,m.metal)
    for(let j=0;j<5;j++)onPath(feed,curve,.26+j*.091,.065,.029,m.dark)
  }
  const tvcs: {s:number;fixed:T.Group;shaft:T.Group;lo:P;hi:P}[]=[]
  for(const s of [-1,1]){
    const fixed=group(scene,'TVC hydraulic cylinder'),shaft=group(scene,'polished TVC piston rod')
    // Both eyes follow their own mount. The polished shaft slides inside the barrel.
    const length=.72
    cyl(fixed,.085,length,[0,length*.50,0],m.machined,32)
    for(const t of [.05,.13,.79,.92]){cyl(fixed,.103,.033,[0,length*t,0],m.bright,36);ring(fixed,.098,.009,length*t+.019,m.dark)}
    for(const x of [-.061,.061])rod(fixed,[x,.08,.061],[x,.63,.061],.011,m.bright,8)
    cyl(fixed,.062,.089,[0,.74,0],m.dark,24)
    ball(fixed,.115,[0,0,0],m.machined);rod(fixed,[-.128,0,0],[.128,0,0],.06,m.dark,24)
    rod(shaft,[0,0,0],[0,.74,0],.043,m.bright,24)
    ball(shaft,.080,[0,0,0],m.machined);rod(shaft,[-.098,0,0],[.098,0,0],.046,m.dark,20)
    const lo:P=[s*.49,1.21,.30],hi:P=[s*.98,2.52,.23]
    tvcs.push({s,fixed,shaft,lo,hi})
  }
  const anchors:Anchor[]=[
    {label:'万向节推力架',english:'GIMBAL BEARING',target:gimbal,point:[-.32,.08,.29],color:'#d9b179'},
    {label:'富氧预燃室',english:'OXYGEN-RICH PREBURNER',target:burners[0],point:[-.14,.08,.19],color:'#8fc5dc'},
    {label:'液氧涡轮泵',english:'OXIDIZER TURBOPUMP',target:pumps[0],point:[-.10,.055,.28],color:'#8fc5dc'},
    {label:'铜合金燃烧室',english:'COPPER CHAMBER LINER',target:chamber,point:[-.33,.34,.35],color:'#dca97b'},
    {label:'液压作动筒',english:'TVC ACTUATOR',target:tvcs[1].fixed,point:[0,.39,.085],color:'#d9b179'},
    {label:'液甲烷涡轮泵',english:'FUEL TURBOPUMP',target:pumps[1],point:[.10,.055,.28],color:'#81c2a9'},
    {label:'同轴旋流喷注盘',english:'COAXIAL INJECTOR PLATE',target:injector,point:[.40,.09,.23],color:'#dca97b'},
    {label:'再生冷却喷管',english:'REGENERATIVE NOZZLE',target:bell,point:[.85,-1.37,.37],color:'#81c2a9'}
  ]
  const up=new T.Vector3(0,1,0),bottom=new T.Vector3(),top=new T.Vector3(),axis=new T.Vector3(0,0,1),dir=new T.Vector3()
  function update(time:number,explode:number,angle:number,throttle:number){
    pivot.rotation.z=angle
    for(const {g,rest,travel} of motions)g.position.copy(rest).addScaledVector(travel,explode)
    common.visible=explode<.46
    for(let j=0;j<2;j++){const sign=j?1:-1;wheels[j].rotation.y=sign*time*(8.5+throttle*18.0);turbines[j].rotation.y=-sign*time*(6.5+throttle*15)}
    for(const {s,lo,hi,fixed,shaft} of tvcs){
      top.set(...hi).add(new T.Vector3(s*.62,.52,0).multiplyScalar(explode))
      bottom.set(...lo);bottom.y-=2.57;bottom.applyAxisAngle(axis,angle);bottom.y+=2.57
      bottom.add(new T.Vector3(s*.62,.52,0).multiplyScalar(explode))
      fixed.position.copy(top);shaft.position.copy(bottom)
      fixed.quaternion.setFromUnitVectors(up,dir.copy(bottom).sub(top).normalize())
      shaft.quaternion.setFromUnitVectors(up,dir.copy(top).sub(bottom).normalize())
    }
  }
  return {root,pivot,bell,chamber,injector,pumps,burners,anchors,routes,update}
}
