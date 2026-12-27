import * as T from 'three'
import {TAU,group,lathe,section,ring,cyl,bolts,surface,radial,flange,rod,pipe,box,onPath,beam,type P} from './geometry'
import {canvasTexture,gaugeTexture,type Palette} from './materials'

const forward=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
function nameplate(g:T.Group,txt:string,at:P,color:string,width=.38){
  const map=canvasTexture(256,74,c=>{
    c.fillStyle='#172426';c.fillRect(0,0,256,74);c.fillStyle=color;c.fillRect(0,0,8,74)
    c.fillStyle='#f1f0df';c.font='bold 36px Menlo';c.textAlign='center';c.fillText(txt,134,51)
  })
  const plate=new T.Mesh(new T.PlaneGeometry(width,width*74/256),new T.MeshStandardMaterial({map,roughness:.48,metalness:.44}))
  plate.position.set(...at);g.add(plate)
}
function gauge(g:T.Group,at:P,m:Palette,fuel:boolean) {
  const base=group(g,'dial pressure transducer',at)
  cyl(base,.10,.053,[0,0,0],m.bright,48,.1,forward)
  const face=new T.Mesh(new T.CircleGeometry(.084,48),new T.MeshStandardMaterial({map:gaugeTexture('P',fuel?'#77d8ab':'#85d4ff'),roughness:.48,metalness:.15}))
  face.position.z=.027;base.add(face)
  rod(base,[0,-.13,-.006],[0,-.09,-.006],.028,m.bronze,6)
}
export function buildPump(parent:T.Group,m:Palette,side:number){
  const fuel=side===1,tag=fuel?m.greenTag:m.blueTag
  const housing=group(parent,'split volute and bearing carrier')
  // Pump local Y is the shaft axis; the service face looks toward the visitor.
  housing.rotation.x=Math.PI/2-.18
  housing.rotation.z=-side*.08
  lathe(housing,[[-.38,.26],[-.34,.34],[-.28,.34],[-.26,.41],[-.19,.46],[-.12,.49],[.02,.53],[.08,.53]],m.dark)
  for(let i=0;i<4;i++)flange(housing,.345+i*.020,-.34+i*.052,m.metal,.027)
  ring(housing,.433,.049,-.12,m.bright)
  const scroll=group(housing,'spiral diffuser casing')
  const a0=.45,a1=TAU+.12,rows:P[][]=[]
  for(let i=0;i<=110;i++){
    const f=i/110,ang=a0+(a1-a0)*f,rc=.424+.038*f,th=.076+.060*f,pts:P[]=[]
    for(let j=0;j<=14;j++){
      const b=TAU*j/14
      pts.push(radial(rc+th*Math.cos(b),ang,.065+th*Math.sin(b)))
    }
    rows.push(pts)
  }
  surface(scroll,rows,fuel?m.machined:m.metal)
  flange(housing,.532,.06,m.dark,.044,.333)
  lathe(housing,[[.067,.16],[.072,.39],[.09,.425],[.13,.427],[.135,.379]],m.gasket)
  const turbine=group(housing,'turbine bladed wheel')
  for(let i=0;i<32;i++){
    const a=i*TAU/32
    surface(turbine,[[radial(.325,a,.091),radial(.411,a+.055,.090)],[radial(.322,a+.056,.117),radial(.409,a+.110,.123)]],m.bronze)
  }
  const wheel=group(housing,'centrifugal impeller')
  lathe(wheel,[[.086,.047],[.092,.357],[.108,.369],[.12,.36],[.128,.28],[.145,.17],[.184,.098]],m.machined)
  for(const r of [.185,.252,.316,.360])ring(wheel,r,.0019,.126,m.dark,0,TAU,56)
  for(let i=0;i<26;i++){
    const a=i*TAU/26,splitter=i%2===1,blade:P[][]=[],back:P[][]=[],tipFace:P[][]=[]
    for(let j=0;j<=12;j++){
      const f=j/12,t=splitter?.53+.47*f:f,angle=a+.88*t-.18*t*t
      const radius=.100+.272*t,low=.142-.022*t
      const lean=(.29-.11*t)*(splitter?.73:1),height=(.108-.038*t)*(splitter?.71:1)
      const tip=low+height,lip=angle+lean,thick=.028-.009*t
      blade.push([radial(radius,angle,low),radial(radius-.004,angle+lean*.32,low+height*.52),radial(radius,lip,tip)])
      back.push([radial(radius,angle+thick,low),radial(radius-.004,angle+lean*.32+thick,low+height*.52),radial(radius,lip+thick*.52,tip)])
      tipFace.push([radial(radius,lip,tip),radial(radius,lip+thick*.52,tip)])
    }
    surface(wheel,blade,splitter?m.machined:m.bright);surface(wheel,back,m.dark);surface(wheel,tipFace,m.bright)
  }
  lathe(wheel,[[.15,.132],[.188,.125],[.213,.105],[.239,.086],[.259,.050],[.261,.032]],m.metal)
  ring(wheel,.100,.005,.218,m.gold)
  cyl(wheel,.049,.031,[0,.268,0],m.bronze,6);cyl(wheel,.020,.003,[0,.285,0],m.gasket,6)
  const split=group(housing,'sectioned pump front flange')
  flange(split,.549,.17,m.bright,.056,.417,.72,TAU-.85)
  ring(split,.493,.013,.203,tag,.72,TAU-.85,100)
  bolts(split,.487,.21,15,.025,m.dark,.72,TAU-.85)
  for(let i=0;i<15;i++){const a=.72+(i+.5)*(TAU-.85)/15;cyl(split,.011,.004,radial(.487,a,.222),m.metal,6)}
  const vol=group(parent,'tangential discharge neck')
  const c=pipe(vol,[[side*.36,.27,-.10],[side*.49,.40,-.11],[side*.49,.57,-.16],[side*.32,.68,-.22]],.11,m.machined)
  onPath(vol,c,.51,.15,.074,m.bright);onPath(vol,c,.59,.128,.029,tag)
  nameplate(parent,fuel?'CH4 / P2':'LOX / P1',[-side*.075,-.48,.365],fuel?'#79c8a6':'#93cef0',.43)
  return {wheel,turbine}
}

export function buildPreburner(g:T.Group,m:Palette,s:number){
  const can=group(g,'sectioned preburner housing')
  const accent=s<0?m.blueTag:m.greenTag
  section(can,[[-.32,.185],[-.27,.239],[-.19,.258],[.18,.258],[.26,.21],[.28,.17]],.048,m.metal,m.bronze,m.gold,.68,Math.PI*1.50)
  const core=group(g,'preburner combustion sleeve')
  lathe(core,[[-.32,.127],[-.26,.162],[-.17,.175],[.17,.175],[.22,.139]],m.hotcan)
  for(let i=0;i<8;i++)ring(core,.177,.011,-.15+i*.043,i%3?m.bronze:m.copper)
  for(const y of [-.255,.18,.259]){flange(can,.278,y,m.bright,.048,.17);bolts(can,.236,y+.027,10,.018,m.dark)}
  ring(can,.257,.018,.105,accent,.68,Math.PI*1.50)
  cyl(can,.15,.06,[0,.30,0],m.dark,32);cyl(can,.10,.08,[0,.365,0],m.bright,6)
  const probe=group(g,'preburner thermocouple')
  cyl(probe,.048,.14,[.095*s,.345,.072],m.bronze,6)
  pipe(probe,[[s*.095,.39,.072],[s*.10,.49,.073],[s*.20,.52,.04],[s*.29,.44,-.024]],.014,m.wire,26,8)
}
export function buildInjector(g:T.Group,m:Palette){
  const distributor=group(g,'injector annular distributor')
  section(distributor,[[-.11,.618],[-.086,.69],[.02,.70],[.079,.675]],.08,m.machined,m.copper,m.gold)
  const face=group(g,'coaxial injector face')
  cyl(face,.633,.050,[0,.065,0],m.copper,96)
  ring(face,.635,.014,.09,m.bright)
  for(const [ri,count] of [[0,1],[.082,8],[.155,14],[.232,21],[.309,29],[.387,35],[.466,42],[.544,48],[.599,53]]){
    for(let i=0;i<count;i++){
      const a=(i+.5*(count%3))*TAU/count,p=radial(ri,a,.091)
      cyl(face,.020,.003,p,m.bores,9)
      ring(face,.019,.0031,.002,m.gold,0,TAU,10,p)
      if(count%2) cyl(face,.005,.005,[p[0],.095,p[2]],m.bronze,6)
    }
  }
  const flangeRing=group(g,'injector fastener circle')
  flange(flangeRing,.743,-.051,m.bright,.059,.639)
  bolts(flangeRing,.695,-.017,24,.029,m.dark)
  for(const a of [-1.25,1.28,2.65]){const p=radial(.69,a,-.09);cyl(distributor,.07,.11,p,m.bronze,6)}
}
export function buildChamber(g:T.Group,m:Palette){
  const liner=group(g,'copper alloy combustion liner')
  const profile:[number,number][]=[[-.23,.285],[-.16,.274],[-.085,.283],[-.025,.313],[.06,.365],[.17,.465],[.28,.529],[.40,.542],[.68,.535],[.76,.568],[.835,.574]]
  section(liner,profile,.061,m.copper,m.liner,m.gold)
  const jacket=group(g,'high pressure chamber jacket')
  section(jacket,[[.24,.542],[.30,.579],[.37,.590],[.62,.587],[.68,.61],[.77,.607]],.030,m.machined,m.dark,m.metal,.57,Math.PI*1.185)
  for(let j=0;j<15;j++){
    const y=.28+j*.032
    ring(jacket,.548+(y>.66?.020:0),.007,y,m.bronze,.43,Math.PI*1.50)
  }
  for(const y of [.34,.62,.77]){
    flange(jacket,y>.7?.647:.604,y,m.bright,.043,y>.7?.551:.532,.57,Math.PI*1.185)
    bolts(jacket,y>.7?.613:.582,y+.023,16,.018,m.dark,.57,Math.PI*1.185)
  }
  const ribs=group(g,'liner thermal lands')
  for(let i=0;i<=54;i++){
    const a=.43+i*Math.PI*1.5/54
    pipe(ribs,profile.slice(0,8).map(([y,r])=>radial(r+.004,a,y)),.0098,i%4===0?m.gold:m.channel,15,5)
  }
  for(const y of [-.20,-.13,-.063])ring(liner,.284+Math.max(0,y+.11)*.24,.021,y,m.bronze,.43,1.5*Math.PI)
  const sensors=group(g,'chamber pressure instrumentation')
  for(const s of [-1,1]){
    rod(sensors,[s*.53,.51,-.12],[s*.69,.51,-.12],.04,m.bronze,6)
    gauge(sensors,[s*.72,.57,-.08],m,s>0)
    pipe(sensors,[[s*.67,.49,-.15],[s*.73,.41,-.16],[s*.72,.05,-.22],[s*.55,-.08,-.3]],.013,m.wire,22,8)
  }
}
export const bellProfile:[number,number][]=Array.from({length:39},(_,i):[number,number]=>{
  // A rounded throat blends into a quadratic Bézier bell in the meridian plane.
  if(i<3){
    const t=i/3
    return [-.19-.087*t,.30+.040*t*t]
  }
  const t=(i-3)/35,s=1-t
  const depth=s*s*.087+2*s*t*.73+t*t*1.41
  const radius=s*s*.340+2*s*t*.918+t*t*1.074
  return [-.19-depth,radius]
}).reverse()
export function buildBell(g:T.Group,m:Palette){
  const shell=group(g,'regenerative bell pressure wall')
  section(shell,bellProfile,.053,m.nozzle,m.liner,m.gold)
  const channels=group(g,'longitudinal regenerative cooling lands')
  for(let i=0;i<=125;i++){
    const a=.43+(i/125)*Math.PI*1.5
    const samples=bellProfile.filter((_,j)=>j%4===0||j===38).map(([y,r])=>radial(r+.001,a,y))
    // Raised channel webs make the section readable even in profile.
    pipe(channels,samples,i%5===0?.0105:.0078,i%5===0?m.bronze:m.channel,15,5)
  }
  const slits=group(g,'exposed cooling slots at the section edge')
  for(const a of [.43,.43+Math.PI*1.5])for(let j=0;j<3;j++){
    const offset=j*.012+.009
    pipe(slits,bellProfile.filter((_,k)=>k%3===0||k===38).map(([y,r])=>radial(r-offset,a,y)),.0039,m.bores,18,5)
  }
  const hoops=group(g,'nozzle circumferential stiffeners')
  for(const i of [0,3,9,16,23,30,35]){
    const [y,r]=bellProfile[i],w=i===0?.054:.040
    flange(hoops,r+.034,y,i===0?m.lip:m.machined,w,r-.012,.43,Math.PI*1.5)
    ring(hoops,r+.032,.008,y+w*.43,m.bright,.43,Math.PI*1.5)
  }
  const skirt=group(g,'skirt coolant collector')
  flange(skirt,1.115,-1.61,m.lip,.066,1.014,.43,Math.PI*1.5)
  ring(skirt,1.113,.014,-1.631,m.bright,.43,Math.PI*1.5)
  for(const y of [-1.60,-1.56])ring(skirt,1.083,.009,y,m.gold,.43,Math.PI*1.5)
  for(const ang of [.50,.43+Math.PI*1.5-.10]){
    const tab=radial(1.075,ang,-1.60);cyl(skirt,.028,.057,tab,m.bright,6)
  }
}
export function buildGimbal(g:T.Group,m:Palette){
  const ringBody=group(g,'upper thrust bearing')
  flange(ringBody,.55,0,m.bright,.13,.333)
  flange(ringBody,.61,.095,m.machined,.085,.343)
  bolts(ringBody,.513,.143,16,.036,m.bright)
  lathe(ringBody,[[-.29,.24],[-.25,.33],[-.16,.39],[-.09,.396],[-.04,.38],[.01,.30]],m.dark)
  for(let i=0;i<5;i++)ring(ringBody,.331+.037*Math.sin(i*.75),.011,-.215+i*.037,m.metal)
  const yoke=group(g,'gimbal clevis and trunnions')
  for(const s of [-1,1]){
    box(yoke,[.16,.26,.29],[s*.515,-.127,.006],m.machined,.044)
    rod(yoke,[s*.40,-.15,0],[s*.646,-.15,0],.081,m.bright,32)
    rod(yoke,[s*.641,-.15,0],[s*.674,-.15,0],.059,m.dark,6)
    beam(yoke,[s*.45,-.010,.12],[s*.98,-.15,.23],.107,.118,m.machined)
    box(yoke,[.16,.15,.21],[s*.95,-.15,.17],m.dark,.026)
    beam(yoke,[s*.47,-.17,.021],[s*.73,-.63,-.22],.10,.11,m.metal)
  }
}
