import * as T from 'three'
import {canvasTexture, makeFinishes, randomSource} from './finishes'
import {TAU, mesh, outline, hole, diskShape, extrusion, cylinder, torus, turned, washer, radialArray, lineTube, spiral, wheelGeometry} from './geometry'

function printedRing(inner:number,outer:number,map:T.Texture) {
  const g=new T.RingGeometry(inner,outer,192)
  const p=g.attributes.position, uv=g.attributes.uv
  for(let i=0;i<p.count;i++) uv.setXY(i,p.getX(i)/outer/2+.5,p.getY(i)/outer/2+.5)
  return {g,m:new T.MeshStandardMaterial({map,transparent:true,roughness:.48,metalness:.36,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})}
}
function trackTexture(tachy:boolean) {
  return canvasTexture(1536,(c,n)=>{
    c.translate(n/2,n/2)
    const out=n/2
    const scale=tachy?2.57:2.29
    const rp=(r:number)=>r/scale*out
    if(tachy) {
      c.fillStyle='#22170e';c.strokeStyle='#473425';c.textAlign='center';c.textBaseline='middle'
      const values=['60','65','70','75','80','85','90','100','110','120','130','150','180','200','240','300','400','500']
      for(let i=0;i<180;i++) {
        c.save();c.rotate(i*TAU/180);c.lineWidth=i%5===0?1.9:1.1
        c.beginPath();c.moveTo(0,-rp(2.485));c.lineTo(0,-rp(i%5===0?2.443:2.466));c.stroke();c.restore()
      }
      values.forEach((v,i)=>{c.save();c.rotate(i*TAU/values.length);c.font='bold 24px Arial';c.fillText(v,0,-rp(2.505));c.restore()})
    }else{
      c.textAlign='center'; c.textBaseline='middle'
      for(let i=0;i<60;i++){
        c.save(); c.rotate(i*TAU/60); c.fillStyle=i%5===0?'#f6e3bd':'#d4c7aa'
        c.fillRect(-1.7,-rp(2.267),3.4,rp(i%5===0?.065:.047))
        if(i%5===0){c.font='bold 29px Arial';c.fillText(String(i===0?60:i).padStart(2,'0'),0,-rp(2.145))}
        c.restore()
      }
    }
  })
}

export function makeWatch() {
  const root=new T.Group(), f=makeFinishes()
  const layers:{g:T.Group,z:number,dz:number}[]=[]
  const tags:Record<string,T.Object3D>={}
  const fittings:{g:T.Group,z:number,lift:number}[]=[]
  function part(name:string,x=0,y=0,z=0,dz=0) {
    const g=new T.Group();g.name=name;g.position.set(x,y,z);root.add(g);layers.push({g,z,dz});return g
  }
  const disc=(p:T.Object3D,r:number,h:number,m:T.Material,x=0,y=0,z=0,n=64)=>mesh(p,cylinder(r,h,n),m,x,y,z)
  const rim=(p:T.Object3D,r:number,w:number,m:T.Material,x=0,y=0,z=0)=>mesh(p,torus(r,w),m,x,y,z)
  const screwGeo=cylinder(.076,.035,24),slotGeo=new T.BoxGeometry(.109,.016,.007),jewelGeo=new T.SphereGeometry(.059,12,8)
  function screw(p:T.Object3D,x:number,y:number,z:number,angle=.5,size=1) {
    const g=new T.Group();g.position.set(x,y,z);g.rotation.z=angle;g.scale.setScalar(size);p.add(g)
    fittings.push({g,z,lift:.22})
    disc(g,.035,.12,f.titanium,0,0,-.077,14)
    disc(g,.090,.019,f.silver,0,0,-.012,32)
    mesh(g,screwGeo,f.blued);mesh(g,slotGeo,f.slot,0,0,.019)
    return g
  }
  function bearing(p:T.Object3D,x:number,y:number,z:number,size=1) {
    const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(size);p.add(g)
    fittings.push({g,z,lift:.16})
    disc(g,.086,.085,f.darkGold,0,0,-.05,24)
    disc(g,.125,.036,f.gold,0,0,0,32);rim(g,.081,.013,f.edge,0,0,.022)
    const j=mesh(g,jewelGeo,f.jewel,0,0,.028);j.scale.set(1.15,1.15,.57)
    disc(g,.020,.012,f.silver,0,0,.063,16)
    return g
  }

  const back=part('Exhibition caseback',0,0,-.40,-2.40)
  mesh(back,washer(1.96,2.48,-.24,.22,.055),f.rose)
  rim(back,2.38,.049,f.rosePolish,0,0,-.22)
  disc(back,2.13,.032,new T.MeshPhysicalMaterial({color:0x343c40,metalness:.75,roughness:.14}),0,0,-.15)
  for(let i=0;i<8;i++){const a=(i+.5)*TAU/8;screw(back,2.26*Math.cos(a),2.26*Math.sin(a),-.25,a)}
  const mid=part('Titanium case middle',0,0,-.12,-1.85)
  mesh(mid,turned([[2.29,-.36],[2.46,-.36],[2.57,-.28],[2.62,-.16],[2.62,.03],[2.59,.15],[2.53,.20],[2.29,.20],[2.29,-.36]]),f.titanium)
  rim(mid,2.589,.025,f.rosePolish,0,0,-.23);rim(mid,2.611,.016,f.black,0,0,-.14)
  rim(mid,2.618,.012,f.silver,0,0,.015)
  const lugOutline=[[1.30,1.88],[1.69,1.77],[1.94,1.73],[1.88,2.16],[1.55,2.91],[1.40,3.03],[1.19,3.00],[1.24,2.66],[1.30,2.28]]
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const g=part('Swept case horn '+sx+' '+sy,0,0,-.40,-1.82)
    const s=outline(lugOutline.map(([x,y])=>[sx*x,sy*y]),true)
    const body=mesh(g,extrusion(s,.35,.058),[f.rose,f.rosePolish])
    const pos=body.geometry.attributes.position
    for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)-Math.pow(Math.max(0,Math.abs(pos.getY(i))-2),1.5)*.32)
    body.geometry.computeVertexNormals()
    const inlay=outline([[1.46,2.1],[1.77,1.96],[1.56,2.56],[1.42,2.83],[1.37,2.78]].map(([x,y])=>[sx*x,sy*y]))
    const facet=mesh(g,extrusion(inlay,.005,.004),f.titanium)
    const v=facet.geometry.attributes.position
    for(let i=0;i<v.count;i++)v.setZ(i,.413-Math.pow(Math.max(0,Math.abs(v.getY(i))-2),1.5)*.32)
    facet.geometry.computeVertexNormals()
  }
  for(const sy of [-1,1]){
    const pin=part('Strap spring bar '+sy,0,2.77*sy,-.82,-1.83)
    const rod=disc(pin,.066,2.75,f.black);rod.rotation.y=Math.PI/2
    for(const sx of [-1,1]){const cap=disc(pin,.077,.19,f.silver,sx*1.27);cap.rotation.y=Math.PI/2}
  }

  // Articulated terminal links follow the curvature of the lugs.
  for(const sy of [-1,1]){
    const link=part('Titanium bracelet end link '+sy,0,0,-.29,-1.81)
    function linkFace(x1:number,x2:number,y0:number,y1:number,z:number,finish:T.Material){
      const s=outline([[x1+.04,y0],[x2-.04,y0],[x2,y0+.085],[x2-.04,y1-.065],[x2-.10,y1],[x1+.08,y1],[x1,y1-.075],[x1,y0+.07]].map(([x,y])=>[x,y*sy]))
      const g=extrusion(s,.156,.026),v=g.attributes.position
      for(let i=0;i<v.count;i++){
        const y=Math.abs(v.getY(i)),d=y-2.18
        v.setZ(i,v.getZ(i)+z-.40*d-.43*d*d-(v.getX(i)**2)*.032)
      }
      g.computeVertexNormals();mesh(link,g,[finish,f.rosePolish])
    }
    linkFace(-1.26,-.625,2.06,2.82,-.022,f.titanium)
    linkFace(.625,1.26,2.06,2.82,-.022,f.titanium)
    linkFace(-.595,.595,2.13,3.03,0,f.rose)
    linkFace(-1.23,-.627,2.855,3.19,-.015,f.titanium)
    linkFace(.627,1.23,2.855,3.19,-.015,f.titanium)
    linkFace(-.585,.585,3.08,3.29,-.018,f.rose)
  }

  const bezel=part('Stepped rose gold tachymeter bezel',0,0,.46,2.35)
  mesh(bezel,turned([[2.27,-.29],[2.55,-.29],[2.62,-.22],[2.65,-.15],[2.645,-.07],[2.59,-.04],[2.57,.02],[2.53,.056],[2.40,.056],[2.33,.02],[2.28,-.038],[2.27,-.29]]),f.rose)
  rim(bezel,2.623,.020,f.rosePolish,0,0,-.165)
  rim(bezel,2.579,.018,f.rosePolish,0,0,-.034)
  rim(bezel,2.384,.018,f.rosePolish,0,0,.043)
  const tach=printedRing(2.39,2.57,trackTexture(true));mesh(bezel,tach.g,tach.m,0,0,.061)
  radialArray(bezel,new T.BoxGeometry(.022,.015,.103),f.titanium,192,(i,o)=>{
    const a=i*TAU/192;o.position.set(Math.cos(a)*2.618,Math.sin(a)*2.618,-.213);o.rotation.z=a
  })
  const chapter=part('Anthracite minute chapter',0,0,.42,1.75)
  mesh(chapter,washer(1.986,2.365,-.13,.145,.014),f.black)
  rim(chapter,2.294,.016,f.gold,0,0,.022);rim(chapter,1.998,.015,f.rosePolish,0,0,.025)
  const track=printedRing(2.00,2.29,trackTexture(false));mesh(chapter,track.g,track.m,0,0,.026)
  radialArray(chapter,new T.BoxGeometry(.009,.052,.010),f.silver,60,(i,o)=>{
    const a=i*TAU/60;o.position.set(Math.sin(a)*2.229,Math.cos(a)*2.229,.032);o.rotation.z=-a
    if(i%5===0)o.scale.set(1.55,1.25,1)
  })
  const baton=extrusion(outline([[-.049,-.112],[.049,-.112],[.059,.096],[.036,.117],[-.036,.117],[-.059,.096]]),.034,.008)
  const insert=new T.BoxGeometry(.044,.147,.018)
  for(let i=0;i<12;i++) {
    const a=i*TAU/12
    const index=part('Applied hour index '+(i||12),Math.sin(a)*2.012,Math.cos(a)*2.012,.469,1.84+i*.009)
    index.rotation.z=-a
    if(!i){mesh(index,baton,f.edge,-.066,0,0);mesh(index,insert,f.lume,-.066,0,.042);mesh(index,baton,f.edge,.066,0,0);mesh(index,insert,f.lume,.066,0,.042)}
    else{mesh(index,baton,f.edge);mesh(index,insert,f.lume,0,0,.042)}
  }

  const base=part('Striped skeleton mainplate',0,0,-.24,-1.25)
  const plate=diskShape(2.26)
  ;[[-1.08,.56,.69],[.04,.13,.73],[1.17,.32,.59],[.04,-1.13,.77],[-1.26,-.78,.37],[1.16,-.88,.39],[.23,1.40,.48],[-1.14,1.37,.22]].forEach(([x,y,r])=>hole(plate,x,y,r))
  mesh(base,extrusion(plate,.11,.016),[f.plate,f.gold])
  rim(base,2.18,.032,f.gold,0,0,.085)
  for(let i=0;i<12;i++){const a=i*TAU/12+.19;screw(base,2.05*Math.cos(a),2.05*Math.sin(a),.147,a,1.07)}
  const lower=part('Perlage lower plate',0,0,-.36,-1.49)
  const lp=diskShape(2.23);hole(lp,.05,-1.06,.72);hole(lp,-1.1,.55,.55);hole(lp,.90,.20,.47)
  mesh(lower,extrusion(lp,.045,.01),f.recess)

  const wheels:{g:T.Group,omega:number,phase:number}[]=[]
  // Compound train. Each wheel engages the pinion on the following arbor.
  const teeth=[72,60,64,32],pinions=[0,12,8,8],angles=[-.52,.27,-1.26]
  const centres=[.954,1.0176,.795]
  const modules=centres.map((distance,i)=>2*distance/(teeth[i]+pinions[i+1]))
  modules.push(.0318)
  const cx=[-1.16],cy=[.61],zs=[.022,-.065,.023,-.075]
  for(let i=1;i<4;i++){
    const a=angles[i-1]
    cx[i]=cx[i-1]+Math.cos(a)*centres[i-1];cy[i]=cy[i-1]+Math.sin(a)*centres[i-1]
  }
  const speed=[0,0,0,-TAU/60]
  for(let i=2;i>=0;i--)speed[i]=-speed[i+1]*pinions[i+1]/teeth[i]
  for(let i=0;i<4;i++){
    const r=teeth[i]*modules[i]/2, g=part(['Mainspring barrel','Centre wheel','Third wheel','Fourth wheel'][i],cx[i],cy[i],zs[i],-.67+i*.225)
    const phase=i===0?0:angles[i-1]+Math.PI-(Math.PI-(angles[i-1]-wheels[i-1].phase)*teeth[i-1])/pinions[i]
    wheels.push({g,omega:speed[i],phase})
    mesh(g,wheelGeometry(teeth[i],r,.065,i===0?4:i===2?6:5),[i===0?f.darkGold:f.gold,f.edge])
    rim(g,r*.865,.014,f.edge,0,0,.068)
    rim(g,r*.19,.018,f.edge,0,0,.07)
    disc(g,.074,.18,f.silver,0,0,.018,24)
    if(i){
      const pin=part('Steel pinion '+i,cx[i],cy[i],zs[i-1],-.67+(i-1)*.225+.035)
      mesh(pin,wheelGeometry(pinions[i],pinions[i]*modules[i-1]/2,.071,0),[f.silver,f.titanium])
      pin.userData.spinsWith=g
    }
    if(!i){
      tags.barrel=g
      const spring=part('Coiled mainspring',cx[0],cy[0],-.045,-.86)
      disc(spring,r*.91,.075,f.recess,0,0,-.027)
      mesh(spring,spiral(.069,r*.87,8.7,.027,.013),f.silver)
      rim(spring,r*.895,.024,f.gold,0,0,.029)
      disc(g,.154,.05,f.gold,0,0,.097);screw(g,0,0,.133,.7,1.1)
    }
  }

  // The equal-tooth transfer pair drives the outer carriage at one revolution per minute.
  const cageY=-1.085,cageX=-.023
  const transferPitch=Math.hypot(cx[3]-cageX,cy[3]-cageY)/2
  const transfer=part('Carriage driving wheel',cx[3],cy[3],-.17,-.96)
  mesh(transfer,wheelGeometry(48,transferPitch,.041,6),[f.blued,f.silver])
  transfer.userData.spinsWith=wheels[3].g
  const lowerCage=part('Carriage drive rim',cageX,cageY,-.17,-1.04)
  mesh(lowerCage,wheelGeometry(48,transferPitch,.041,4),[f.gold,f.edge])
  const driveAngle=Math.atan2(cageY-cy[3],cageX-cx[3])
  const carrierPhase=2*driveAngle+Math.PI-Math.PI/48-wheels[3].phase
  const reserve=part('Power reserve sector',-1.36,-.57,.161,.94)
  const gaugeR=.457
  disc(reserve,gaugeR,.064,f.rosePolish)
  const gaugeMap=canvasTexture(512,(c,n)=>{
    c.fillStyle='#272724';c.fillRect(0,0,n,n);c.translate(n/2,n/2)
    c.strokeStyle='#a38b64';c.lineWidth=2;c.beginPath();c.arc(0,0,224,-Math.PI*1.03,.03*Math.PI);c.stroke()
    c.textAlign='center';c.textBaseline='middle'
    for(let i=0;i<=24;i++){
      c.save();const a=-Math.PI/2+i*Math.PI/24;c.rotate(a)
      c.strokeStyle=i<4?'#ba7963':'#dfd4b9';c.lineWidth=i%4===0?5:3
      c.beginPath();c.moveTo(0,-219);c.lineTo(0,i%4===0?-188:-201);c.stroke()
      if(i%12===0){c.fillStyle='#e0d5b9';c.font='32px Georgia';c.fillText(String(i*3),0,-153)}c.restore()
    }
    c.fillStyle='#d6c5aa';c.font='29px Georgia';c.fillText('RÉSERVE',0,85)
    c.font='19px Arial';c.fillText('D E   M A R C H E',0,116)
  })
  mesh(reserve,new T.CircleGeometry(gaugeR-.025,80),new T.MeshStandardMaterial({map:gaugeMap,metalness:.26,roughness:.42}),0,0,.038)
  rim(reserve,gaugeR-.010,.011,f.edge,0,0,.038)
  const indicator=new T.Group();reserve.add(indicator)
  mesh(indicator,extrusion(outline([[0,.371],[.028,.14],[.025,-.084],[-.025,-.084],[-.028,.14]]),.012,.003),f.rosePolish,0,0,.052)
  bearing(reserve,0,0,.084,.63)
  const windingGear=part('Crown winding wheel',1.625,.054,-.025,-.45)
  const windingDistance=Math.hypot(.025,.613)
  mesh(windingGear,wheelGeometry(33,windingDistance*33/55,.051,6),[f.gold,f.edge])
  screw(windingGear,0,0,.078,.34,.83)
  const ratchet=part('Winding ratchet',1.60,-.559,-.025,-.56)
  const wr=windingDistance*22/55
  mesh(ratchet,wheelGeometry(22,wr,.045,0,true),[f.titanium,f.silver])
  screw(ratchet,0,0,.075,.6,.67)
  
  function bridge(name:string,coords:number[][],holes:number[][],z:number,lift:number) {
    const p=part(name,0,0,z,lift),s=outline(coords,true)
    holes.forEach(([x,y,r])=>hole(s,x,y,r))
    mesh(p,extrusion(s,.082,.025),[f.bridge,f.rosePolish]);return p
  }
  const left=bridge('Openworked barrel bridge',[[-1.88,.89],[-1.65,1.31],[-1.37,1.37],[-1.44,1.10],[-1.26,.89],[-.98,.73],[-.81,.51],[-.48,.34],[-.23,.28],[-.15,.12],[-.33,.025],[-.62,.16],[-.96,.31],[-1.24,.40],[-1.47,.62],[-1.70,.71]],[],.19,.59)
  screw(left,-1.60,1.13,.105,1.2,1.16);bearing(left,-1.16,.61,.108,1.15)
  tags.jewel=bearing(left,cx[1],cy[1],.11,.91)
  const right=bridge('Going train finger bridge',[[1.31,1.39],[1.60,1.14],[1.61,.89],[1.47,.58],[1.26,.31],[1.29,.03],[1.42,-.39],[1.42,-.70],[1.26,-.79],[1.10,-.61],[1.13,-.34],[1.04,-.03],[.85,.17],[.60,.25],[.51,.41],[.65,.54],[.87,.53],[1.08,.65],[1.28,.88],[1.24,1.16]],[],.18,.72)
  screw(right,1.44,1.10,.11,-.70,1.22);bearing(right,cx[2],cy[2],.112,1.06)
  bearing(right,cx[3],cy[3],.114,.86)
  const cradle=bridge('Tourbillon bearing cradle',[[-1.70,-.96],[-1.40,-1.41],[-.82,-1.62],[-.72,-1.41],[-.78,-1.18],[-.86,-1.03],[-1.13,-1.12],[-1.36,-1.03],[-1.54,-.85]],[],.155,.38)
  screw(cradle,-1.45,-1.09,.106,-.8,1.19)
  const saddle=bridge('Balance cock',[[.71,-1.54],[1.03,-1.65],[1.42,-1.41],[1.61,-1.08],[1.52,-.94],[1.32,-1.02],[1.09,-1.19],[.80,-1.18],[.68,-1.32]],[],.153,.46)
  screw(saddle,1.36,-1.23,.11,.5,1.15)
  for(let i=0;i<6;i++){const a=(i+.68)*TAU/6;const p=part('Plate pillar '+i,1.89*Math.cos(a),1.89*Math.sin(a),-.035,-.25+i*.035);disc(p,.103,.33,f.gold);screw(p,0,0,.19,i,1.03)}

  const moon=part('Aventurine moonphase dial',.025,1.146,.183,1.04)
  mesh(moon,turned([[0,-.07],[.634,-.07],[.672,-.008],[.657,.036],[.611,.066],[0,.066]]),f.rosePolish)
  const starMap=canvasTexture(512,(ctx,n)=>{
    const gr=ctx.createRadialGradient(168,168,12,252,260,280);gr.addColorStop(0,'#233751');gr.addColorStop(.52,'#14273a');gr.addColorStop(1,'#0b1222');ctx.fillStyle=gr;ctx.fillRect(0,0,n,n)
    const rand=randomSource(148)
    for(let i=0;i<4600;i++){ctx.fillStyle=rand()>.62?'rgba(215,188,135,.36)':'rgba(173,194,211,.28)';ctx.fillRect(rand()*n,rand()*n,rand()*1.9+.25,rand()*1.5+.3)}
    for(let i=0;i<48;i++){
      const x=rand()*n,y=rand()*n,s=rand()*5+1;ctx.fillStyle='#efe4c9'
      ctx.beginPath();ctx.moveTo(x,y-s);ctx.quadraticCurveTo(x,y,x+s*.8,y);ctx.quadraticCurveTo(x,y,x,y+s);ctx.quadraticCurveTo(x,y,x-s*.8,y);ctx.quadraticCurveTo(x,y,x,y-s);ctx.fill()
    }
  })
  const skyMat=new T.MeshStandardMaterial({map:starMap,metalness:.08,roughness:.64,envMapIntensity:.25})
  const sky=mesh(moon,new T.CircleGeometry(.612,96),skyMat,0,0,.072)
  rim(moon,.616,.016,f.edge,0,0,.083)
  radialArray(moon,new T.BoxGeometry(.009,.028,.006),f.darkGold,59,(i,o)=>{
    const a=i*TAU/59;o.position.set(Math.cos(a)*.635,Math.sin(a)*.635,.064);o.rotation.z=a-Math.PI/2
  })
  const lunarDisc=new T.Group();moon.add(lunarDisc)
  const moonMap=canvasTexture(256,(c,n)=>{
    c.fillStyle='#dec088';c.fillRect(0,0,n,n);const rand=randomSource(399)
    for(let k=0;k<190;k++){const x=rand()*n,y=rand()*n,r=rand()*9+1;c.fillStyle='rgba(114,83,45,.16)';c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.strokeStyle='rgba(255,231,178,.34)';c.stroke()}
  })
  const planet=mesh(lunarDisc,new T.SphereGeometry(.19,44,28),new T.MeshStandardMaterial({map:moonMap,metalness:.4,roughness:.48}),.03,.132,.092);planet.scale.z=.21
  const horizon=new T.Shape();horizon.moveTo(-.568,-.222);horizon.bezierCurveTo(-.39,-.022,-.20,-.052,-.04,-.209);horizon.bezierCurveTo(.095,.007,.35,.019,.569,-.218);horizon.absarc(0,0,.61,-.366,-Math.PI+.37,true);horizon.closePath()
  mesh(moon,extrusion(horizon,.014,.006),f.blued,0,0,.119)
  const starsSeed=randomSource(701)
  for(let i=0;i<16;i++){const a=starsSeed()*TAU,r=.54*Math.sqrt(starsSeed()),x=Math.cos(a)*r,y=Math.sin(a)*r;if(y>-.12&&Math.hypot(x-.03,y-.132)>.22)mesh(lunarDisc,new T.OctahedronGeometry(i%3===0?.024:.011),f.nightInk,x,y,.09)}
  tags.moon=moon

  const cart=part('Tri-axial tourbillon carriage',cageX,cageY,.14,.19);tags.cage=cart
  const carriage=new T.Group();cart.add(carriage)
  rim(carriage,.747,.041,f.rosePolish);rim(carriage,.696,.022,f.titanium)
  const middle=new T.Group();carriage.add(middle);middle.rotation.x=.4
  rim(middle,.638,.033,f.silver);rim(middle,.600,.014,f.edge)
  const rotor=new T.Group();middle.add(rotor)
  const balance=new T.Group();rotor.add(balance)
  rim(balance,.48,.038,f.gold,0,0,.014)
  for(let i=0;i<3;i++){
    const a=i*TAU/3
    const arm=mesh(balance,new T.BoxGeometry(.041,.46,.025),f.edge,Math.sin(a)*.24,Math.cos(a)*.24,.008);arm.rotation.z=-a
  }
  radialArray(balance,cylinder(.045,.055,12),f.rosePolish,12,(i,o)=>{const a=i*TAU/12;o.position.set(.482*Math.cos(a),.482*Math.sin(a),.014)})
  const coil=mesh(rotor,spiral(.054,.355,5.3,.069,.009),f.blued)
  for(let i=0;i<3;i++){
    const a=i*TAU/3+.18
    const pts=[new T.Vector3(.065,0,.135),new T.Vector3(.258,.086,.161),new T.Vector3(.48,.142,.129),new T.Vector3(.68,.075,.027)]
    const arm=mesh(carriage,lineTube(pts,.028),i===1?f.silver:f.rosePolish);arm.rotation.z=a
    screw(carriage,Math.cos(a+.10)*.68,Math.sin(a+.10)*.68,.046,a,.62)
    mesh(carriage,new T.SphereGeometry(.03,10,8),f.nightInk,Math.cos(a+.2)*.741,Math.sin(a+.2)*.741,.029)
  }
  bearing(carriage,0,0,.173,1.02)
  const escapeSupport=part('Escapement platform',cageX,cageY,.14,.19)
  const escapeStage=new T.Group();escapeSupport.add(escapeStage)
  const escapeTilt=new T.Group();escapeStage.add(escapeTilt)
  const escapeInner=new T.Group();escapeTilt.add(escapeInner)
  const escape=new T.Group();escapeInner.add(escape)
  escape.position.set(.425,.19,-.048);tags.escape=escape
  mesh(escape,wheelGeometry(15,.218,.035,5,true),[f.gold,f.edge]);disc(escape,.028,.07,f.blued)
  const pallet=new T.Group();escapeInner.add(pallet);pallet.position.set(.217,.06,.01)
  const fork=outline([[-.14,-.06],[-.16,-.024],[-.074,.026],[.033,.057],[.124,.118],[.146,.106],[.071,.015],[.113,-.07],[.079,-.088],[.008,-.015],[-.08,-.017]])
  mesh(pallet,extrusion(fork,.024,.004),f.silver)
  for(const [x,y] of [[.129,.10],[.092,-.075]])mesh(pallet,new T.BoxGeometry(.039,.036,.035),f.jewel,x,y,.032)

  const nameplate=part('Maker cartouche',0,.522,.44,1.26)
  const plaque=outline([[-.52,0],[-.43,-.106],[.43,-.106],[.52,0],[.44,.097],[-.44,.097]])
  mesh(nameplate,extrusion(plaque,.018,.008),[f.black,f.edge])
  const sign=canvasTexture(512,(c,n)=>{c.fillStyle='#f3debb';c.font='61px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText('A S T R A',n/2,n/2)})
  mesh(nameplate,new T.PlaneGeometry(.91,.90),new T.MeshBasicMaterial({map:sign,transparent:true,depthWrite:false}),0,0,.029)

  function hand(length:number,width:number,lift:number,z:number,name:string) {
    const p=part(name,0,0,z,lift)
    const s=outline([[0,length],[width*.94,length*.72],[width,length*.23],[width*.565,.12],[width*.40,-.26],[0,-.32],[-width*.40,-.26],[-width*.565,.12],[-width,length*.23],[-width*.94,length*.72]])
    const passage=outline([[0,.21],[width*.50,length*.30],[width*.51,length*.62],[0,length*.75],[-width*.51,length*.62],[-width*.50,length*.30]])
    s.holes.push(passage)
    mesh(p,extrusion(s,.035,.012),[f.rosePolish,f.edge])
    const shard=outline([[0,length*.95],[width*.50,length*.735],[0,length*.630],[-width*.50,length*.735]])
    mesh(p,extrusion(shard,.006,.003),f.lume,0,0,.04)
    return p
  }
  const hour=hand(1.38,.106,1.98,.55,'Skeleton hour hand')
  const minute=hand(1.89,.078,2.09,.61,'Skeleton minute hand')
  const seconds=part('Sweep seconds',0,0,.674,2.18)
  const needle=outline([[0,1.94],[.012,1.6],[.016,.04],[.028,-.55],[-.028,-.55],[-.016,.04],[-.012,1.6]])
  mesh(seconds,extrusion(needle,.016,.002),f.rosePolish)
  rim(seconds,.063,.014,f.rosePolish,0,-.545,.015)
  disc(seconds,.14,.06,f.edge,0,0,.038);disc(seconds,.096,.036,f.black,0,0,.08);disc(seconds,.043,.026,f.rosePolish,0,0,.11)
  const crownBase=part('Winding stem',2.59,0,-.003,-1.70)
  const stem=disc(crownBase,.155,.43,f.rosePolish,.10);stem.rotation.y=Math.PI/2
  const crown=part('Fluted winding crown',2.92,0,-.005,-1.70)
  const crownAxis=new T.Group();crown.add(crownAxis);crownAxis.rotation.y=Math.PI/2
  mesh(crownAxis,turned([[.01,-.23],[.18,-.23],[.209,-.18],[.225,-.13],[.262,-.10],[.265,.11],[.236,.166],[.192,.176],[.01,.176]],80),f.rose)
  radialArray(crownAxis,new T.BoxGeometry(.031,.029,.213),f.rosePolish,36,(i,o)=>{const a=i*TAU/36;o.position.set(Math.cos(a)*.260,Math.sin(a)*.26,.003);o.rotation.z=a})
  disc(crownAxis,.199,.026,f.titanium,0,0,.18);rim(crownAxis,.178,.012,f.rosePolish,0,0,.20)
  for(let i=0;i<4;i++){const blade=mesh(crownAxis,new T.BoxGeometry(.018,.245,.012),f.edge,0,0,.20);blade.rotation.z=i*Math.PI/4}
  const crystal=part('Domed sapphire crystal',0,0,.55,2.93);tags.crystal=crystal
  const glass=new T.ShaderMaterial({
    side:T.FrontSide,
    vertexShader:'varying vec3 N;varying float D;void main(){N=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);D=-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying vec3 N;varying float D;void main(){gl_FragColor=vec4(normalize(N).xy*.5+.5,D,1.);}'

  })
  const gp=Array.from({length:35},(_,i)=>{const t=i/34;return [2.349*(1-t),.008+.34*(1-Math.pow(1-t,3.65))]})
  mesh(crystal,turned(gp),glass).layers.set(1)
  rim(crystal,2.333,.012,new T.MeshPhysicalMaterial({color:0xc8d7dc,transparent:true,opacity:.48,metalness:.76,roughness:.13}))
  const spinningPinions=layers.map(l=>l.g).filter(g=>g.userData.spinsWith)

  const invTilt=new T.Quaternion(),invRotor=new T.Quaternion()
  function update(t:number,e:number,night:number,wind:number) {
    for(const {g,z,dz} of layers)g.position.z=z+dz*e*1.27
    for(const {g,z,lift} of fittings)g.position.z=z+lift*e
    for(const w of wheels)w.g.rotation.z=w.phase+w.omega*t
    for(const pin of spinningPinions)pin.rotation.z=pin.userData.spinsWith.rotation.z
    lowerCage.rotation.z=t*TAU/60+carrierPhase;carriage.rotation.z=lowerCage.rotation.z;middle.rotation.x=.5+t*TAU/20
    rotor.rotation.y=.28+t*TAU/40
    escapeStage.rotation.copy(carriage.rotation);escapeTilt.rotation.copy(middle.rotation);escapeInner.rotation.copy(rotor.rotation)
    // Apply service offsets in the case axis even as the nested gimbals turn.
    middle.position.z=.25*e
    invTilt.copy(middle.quaternion).invert()
    rotor.position.set(0,0,.22*e).applyQuaternion(invTilt)
    invRotor.copy(middle.quaternion).multiply(rotor.quaternion).invert()
    balance.position.set(0,0,.15*e).applyQuaternion(invRotor)
    escapeTilt.position.z=middle.position.z
    escapeInner.position.copy(rotor.position)
    escape.position.set(0,0,-.25*e).applyQuaternion(invRotor)
    escape.position.x+=.425;escape.position.y+=.19;escape.position.z-=.048
    pallet.position.set(0,0,-.14*e).applyQuaternion(invRotor)
    pallet.position.x+=.217;pallet.position.y+=.06;pallet.position.z+=.01
    const phase=t*TAU*4, beat=t*8, frac=beat%1
    balance.rotation.z=Math.sin(phase)*1.80
    coil.position.copy(balance.position)
    coil.rotation.z=Math.sin(phase)*.20;coil.scale.setScalar(1+.052*Math.sin(phase))
    escape.rotation.z=-(Math.floor(beat)+T.MathUtils.smoothstep(frac,.06,.23))*Math.PI/15
    pallet.rotation.z=.19*Math.tanh(6*Math.sin(phase))
    const clock=10*3600+9*60+37+t
    hour.rotation.z=-clock*TAU/43200;minute.rotation.z=-clock*TAU/3600;seconds.rotation.z=-(Math.floor(clock*8)/8)*TAU/60
    lunarDisc.rotation.z=t*TAU/(29.53059*86400);sky.rotation.z=.05+lunarDisc.rotation.z
    crownAxis.rotation.z=wind
    windingGear.rotation.z=.3-wind*.24;ratchet.rotation.z=Math.atan2(-.613,-.025)*2.5+Math.PI-(Math.PI+33*.3)/22+wind*.36
    indicator.rotation.z=-Math.PI*(Math.min(1,.69+Math.abs(wind)*.018)-.5)
    f.lume.color.setRGB(1-.79*night,.87+.09*night,.66+.18*night)
    f.lume.emissiveIntensity=night*1.85;f.nightInk.emissiveIntensity=night*1.70
    skyMat.emissive.setHex(0x142b47);skyMat.emissiveIntensity=night*.3
  }
  update(0,0,0,0)
  return {root,tags,crown,update,count:layers.length}
}
