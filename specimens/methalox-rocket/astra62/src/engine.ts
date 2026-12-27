import * as T from 'three'
import {v,TAU,mat,part,mesh,box,cyl,ring,ball,pipe,collars,braid,rod,lathe,tag,gauge,batch,random,type Point,type Parent} from './fabrication'

export function buildEngine(scene:T.Scene) {
 const stand=part(scene,'Static-fire test stand'), joint=part(scene,'TVC pivot',[0,3.04,0])
 const engine=part(joint,'Engine assembly',[0,-3.04,0])
 const buckets:T.Group[]=[], sections:{group:T.Group,delta:Point}[]=[]
 const anchors:T.Object3D[]=[]
 const anchor=(p:Parent,i:number,pos:Point)=>{anchors[i]=part(p,'Inspection datum',pos)}
 function section(name:string,delta:Point){const group=part(engine,name);buckets.push(group);sections.push({group,delta});return group}
 const mount=section('Thrust suspension',[0,1.15,0]), left=section('Oxygen turbomachinery',[-1.48,.36,0]),right=section('Methane turbomachinery',[1.48,.36,0])
 const injector=section('Injector deck',[0,.84,.33]),liner=section('Copper chamber liner',[0,-.06,.45]),jacket=section('Chamber jacket',[0,.04,-.58])
 const nozzle=section('Regenerative bell',[0,-1.16,0]), lines=section('Feedlines and harnesses',[0,.07,-.35])
 const rotors:T.Group[]=[],plumeRoot=part(nozzle,'Plume emitter',[0,-1.55,0])
 const flows:{curve:T.CatmullRomCurve3,color:number}[]=[]
 function trace(p:Parent,coords:Point[],r:number,m:T.Material,color:number){
   pipe(p,coords,r,m);flows.push({curve:new T.CatmullRomCurve3(coords.map(q=>v(...q))),color})
 }
 function flange(parent:Parent,x:number,y:number,z:number,r:number,m:T.Material=mat.steel,n=12){
   const p=part(parent,'Bolted flange')
   cyl(p,r,.078,[x,y,z],m,48)
   for(let i=0;i<n;i++){const a=i/n*TAU;cyl(p,.034,.049,[x+Math.sin(a)*r*.85,y+.056,z+Math.cos(a)*r*.85],mat.dark,6)}
 }
 // The yoke carries twin pinned actuator clevises and a hollow machined bearing.
 for(const h of [3.02,3.22,3.47]){ring(mount,.78,h===3.22?.12:.071,[0,h,0],h===3.22?mat.dark:mat.steel);ring(mount,.58,.044,[0,h,0],mat.gold)}
 cyl(mount,.41,.54,[0,3.17,0],mat.black,48);cyl(mount,.5,.13,[0,3.49,0],mat.light)
 for(let i=0;i<12;i++){
   const a=i/12*TAU,x=Math.sin(a),z=Math.cos(a)
   cyl(mount,.049,.12,[x*.79,3.51,z*.79],mat.light,6)
   if(i%2===0)rod(mount,[x*.42,3.48,z*.42],[x*.77,3.04,z*.77],.059,mat.satin)
 }
 const actuators:{sleeve:T.Mesh,shaft:T.Mesh,sign:number}[]=[]
 for(const s of [-1,1]){
   const a:Point=[s*1.42,3.22,-.07],b:Point=[s*.83,1.87,.24]
   const sleeve=rod(mount,a,[s*1.12,2.55,.08],.132,mat.satin,32)
   const shaft=rod(mount,[s*1.17,2.64,.06],b,.075,mat.light,24)
   // Keep the visible moving rods separate from the batched bracket.
   actuators.push({sleeve,shaft,sign:s})
   for(const pos of [a,b]){ball(mount,.15,pos,mat.dark);const pin=cyl(mount,.065,.35,pos,mat.gold,16);pin.rotation.x=Math.PI/2}
   for(const z of [-.3,.31])rod(mount,[s*.24,3.4,z],[s*1.39,3.2,z],.092,mat.steel)
   const flex:Point[]=[[s*1.38,3.12,0],[s*1.57,2.97,.14],[s*1.51,2.61,.25],[s*1.19,2.47,.27]]
   braid(mount,flex,.047)
 }
 anchor(mount,0,[-.65,3.48,.22])

 // Each open pump casing has a scalloped cast volute, a bearing hub and curved impeller vanes.
 function impellerBlade(radius:number,angle:number) {
   const positions:number[]=[],indices:number[]=[]
   for(let j=0;j<=12;j++){
     const t=j/12,r=radius*(.19+t*.79),a=angle+t*.97,x=r*Math.cos(a),y=r*Math.sin(a)
     const w=.012*(1-.45*t)
     for(const [side,lip] of [[-1,0],[1,0],[-1,1],[1,1]]){
       const pitch=a+lip*(.54-.24*t), radius=r+w*side
       positions.push(radius*Math.cos(pitch),radius*Math.sin(pitch),lip*(.146-.089*t))
     }
     if(j){const k=j*4,q=k-4;indices.push(q,q+2,k,q+2,k+2,k,q+2,q+3,k+2,q+3,k+3,k+2,q+1,k+1,q+3,q+3,k+1,k+3)}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g
 }
 for(const s of [-1,1]){
   const unit=s<0?left:right,accent=s<0?mat.blue:mat.teal,color=s<0?0x67d6ed:0x5cd6b4
   const head=part(unit,'Scroll housing',[s*1.26,1.93,.13]);head.rotation.y=s*.37+.21;head.position.y+=s*.115;head.position.z+=s*.075
   const rotor=part(head,'Centrifugal wheel',[0,0,.47]);buckets.push(rotor);rotors.push(rotor)
   const cap=(r:number,h:number,z:number,m:T.Material)=>{const c=cyl(head,r,h,[0,0,z],m,64);c.rotation.x=Math.PI/2;return c}
   cap(.64,.46,-.04,mat.dark);cap(.67,.13,.12,mat.satin);cap(.60,.18,.23,mat.steel)
   cap(.55,.065,.36,mat.black);cap(.48,.09,.40,mat.black)
   for(const r of [.20,.29,.38,.46])ring(head,r,.009,[0,0,.448],mat.dark,'z')
   const cover=ring(head,.556,.082,[0,0,.425],mat.dark,'z',Math.PI*.52,36);cover.rotation.z=s<0?2.1:4.43
   for(let k=0;k<23;k++){const a=k/23*TAU;const vane=box(rotor,[.11,.024,.12],[.61*Math.cos(a),.61*Math.sin(a),-.79],mat.light);vane.rotation.z=a+.50;vane.rotation.x=.38}
   ring(head,.50,.027,[0,0,.49],mat.gold,'z');ring(head,.635,.034,[0,0,.32],mat.light,'z')
   const casing:Point[]=[]
   for(let i=0;i<=76;i++){const t=i/76,a=t*TAU*.93-.76,r=.57+.085*t;casing.push([Math.cos(a)*r,Math.sin(a)*r,.31+.055*t])}
   pipe(head,casing,.091,mat.satin,90,18)
   for(let i=0;i<16;i++){
     const a=i/16*TAU,x=Math.cos(a)*.625,y=Math.sin(a)*.625
     const bolt=cyl(head,.035,.06,[x,y,.43],mat.light,6);bolt.rotation.x=Math.PI/2
   }
   for(let i=0;i<17;i++){mesh(rotor,impellerBlade(.46,i/17*TAU),i%5===0?mat.satin:mat.steel)}
   const hub=cyl(rotor,.119,.133,[0,0,.065],mat.steel,24);hub.rotation.x=Math.PI/2
   const nut=cyl(rotor,.078,.16,[0,0,.10],mat.gold,6);nut.rotation.x=Math.PI/2
   const pb=part(unit,'Preburner bottle',[s*.94,2.44,-.03])
   lathe(pb,[[-.36,.18],[-.29,.3],[-.18,.32],[.28,.32],[.41,.27],[.48,.13],[.56,.12]],mat.satin)
   for(const y of [-.22,-.1,.18,.34])flange(pb,0,y,0,.342,mat.steel,8)
   for(let k=0;k<7;k++){
     const a=k/7*TAU;rod(pb,[.33*Math.sin(a),-.16,.33*Math.cos(a)],[.33*Math.sin(a),.33,.33*Math.cos(a)],.022,mat.dark,8)
   }
   const sense:Point[]=[[s*.98,2.89,.03],[s*1.08,3.02,.10],[s*1.33,3.03,.15],[s*1.41,2.84,.26]]
   pipe(unit,sense,.035,mat.gold,28,10)
   const crown=part(unit,'Oxidizer or fuel inlet',[s*1.63,2.37,-.12])
   const input:Point[]=[[0,-.16,0],[s*.16,.03,0],[s*.18,.33,-.09],[s*.06,.51,-.16],[s*.02,.74,-.22]]
   pipe(crown,input,.19,s<0?mat.ice:mat.satin,36,24)
   collars(crown,input,.214,6,mat.light,.044)
   flange(crown,s*.02,.69,-.22,.235,accent,8)
   tag(unit,s<0?'LOX  /  O₂':'LCH₄  /  F',.46,.105,[s*1.24,2.62,.24],s<0?'#496c7a':'#42665b')
   const port=part(unit,'Manifold union',[s*.53,1.47,.14])
   const unionNut=cyl(port,.17,.115,[0,0,0],mat.satin,8)
   unionNut.rotation.z=s*.29
   ring(port,.15,.021,[0,.072,0],mat.gold)
   const manifold:Point[]=[[s*.89,2.57,-.23],[s*.6,2.76,-.16],[s*.36,2.65,.02],[s*.33,2.2,.21],[s*.42,1.82,.24],[s*.54,1.44,.14]]
   pipe(unit,manifold,.156,mat.dark,54,22);collars(unit,manifold,.166,32,mat.satin,.034)
   ring(unit,.13,.035,[s*1.81,1.49,.37],accent,'z')
   const bearing=part(unit,'Bearing oil cup',[s*1.65,2.15,.13])
   cyl(bearing,.077,.18,[0,0,0],mat.dark,16)
   cyl(bearing,.089,.046,[0,.093,0],mat.copper,8)
   pipe(bearing,[[0,-.08,0],[s*.06,-.15,.02],[s*.12,-.20,.06]],.023,mat.gold,15,7)
   const down:Point[]=[[s*1.76,1.75,.37],[s*1.81,1.49,.37],[s*1.65,1.22,.37],[s*1.25,1.18,.6],[s*.89,1.38,.53],[s*.72,1.49,.33]]
   trace(unit,down,.103,mat.steel,color);collars(unit,down,.119,7,accent,.040)
   anchor(unit,s<0?1:5,[s*1.26,1.96,.67]);if(s>0)anchor(unit,4,[.94,2.84,.12])
 }
 // A three-quarter shell leaves a continuous quarter-window down the hot section.
 const start=1.32,span=TAU-Math.PI/2
 function shell(p:Parent,profile:number[][],m:T.Material){return lathe(p,profile,m,start,span)}
 function edgeRails(p:Parent,profile:number[][],r:number,m:T.Material){
   for(const a of [start,start+span])pipe(p,profile.map(([y,radius])=>[Math.sin(a)*radius,y,Math.cos(a)*radius] as Point),r,m,64,8)
 }
 const br=(p:Parent,r:number,y:number,h:number,m:T.Material)=>shell(p,[[y-h/2,r-.022],[y-h/2,r],[y+h/2,r],[y+h/2,r-.022]],m)
 const deck=part(injector,'Sectioned injector plenum',[0,1.57,0])
 deck.rotation.x=-.40
 const rimProfile=[[-.10,.732],[-.10,.846],[-.03,.865],[.08,.865],[.12,.820],[.12,.735]]
 shell(deck,rimProfile,mat.dark);edgeRails(deck,rimProfile,.019,mat.steel)
 cyl(deck,.745,.088,[0,0,0],mat.dark,72)
 for(let i=0;i<24;i++){
   const a=start+i/24*span
   cyl(deck,.032,.055,[.807*Math.sin(a),.136,.807*Math.cos(a)],mat.light,6)
 }
 for(let row=0;row<9;row++){
   const n=row===0?1:row*7
   for(let i=0;i<n;i++){
     const a=(i+.39*(row%2))/n*TAU,r=row*.083,x=Math.cos(a)*r,z=Math.sin(a)*r
     cyl(deck,.030,.057,[x,-.073,z],mat.copper,12)
     cyl(deck,.018,.004,[x,-.104,z],mat.black,10)
     cyl(deck,.024,.008,[x,.048,z],mat.bronze,10)
     cyl(deck,.015,.005,[x,.054,z],mat.black,9)
   }
 }
 anchor(injector,2,[-.58,1.62,.39])
 const chamber=[[.05,.4],[.22,.47],[.46,.67],[.62,.75],[1.31,.75],[1.45,.71]]
 shell(liner,chamber,mat.hot);edgeRails(liner,chamber,.034,mat.copper)
 const cutFace=chamber.map(([y,r])=>[y,r*.91])
 shell(liner,cutFace,mat.copper)
 for(let i=0;i<60;i++){const a=start+i/59*span
   pipe(liner,chamber.map(([y,r])=>[Math.sin(a)*(r+.006),y,Math.cos(a)*(r+.006)] as Point),.013,mat.gold,22,5)
 }
 anchor(liner,6,[.35,.66,.61])
 const jacketShape=[[.04,.45],[.23,.53],[.48,.76],[.58,.80],[1.31,.80],[1.46,.76]]
 shell(jacket,jacketShape,mat.dark);edgeRails(jacket,jacketShape,.036,mat.light)
 for(const y of [.55,.64,.84,1.08,1.30,1.42])br(jacket,.832,y,.047,mat.steel)
 for(let j=0;j<13;j++){
   const a=start+.08+j*(span-.16)/12
   rod(jacket,[.835*Math.sin(a),.55,.835*Math.cos(a)],[.835*Math.sin(a),1.40,.835*Math.cos(a)],.024,mat.light,8)
 }
 const profile:number[][]=[]
 for(let i=0;i<=34;i++){
   const u=i/34;const y=.14-u*1.69
   const r=.402+1.00*(1-Math.cos(Math.min(1,u/.43)*Math.PI/2))*.16+.88*(1-Math.cos(u*Math.PI))*.5+.11*u
   profile.push([y,r])
 }
 shell(nozzle,profile,mat.dark);shell(nozzle,profile.map(([y,r])=>[y,r-.043]),mat.bronze)
 edgeRails(nozzle,profile,.028,mat.gold)
 for(let j=0;j<128;j++){
   const a=start+j/127*span
   pipe(nozzle,profile.filter((_,i)=>i%2===0).map(([y,r])=>[Math.sin(a)*(r+.01),y,Math.cos(a)*(r+.01)] as Point),.012,j%8===0?mat.bronze:mat.satin,24,5)
 }
 for(const [i,h] of [[2,.043],[8,.036],[16,.045],[24,.057],[31,.054],[34,.085]])br(nozzle,profile[i][1]+.04,profile[i][0],h,mat.light)
 for(const a of [start+.045,start+.085,start+.135,start+span-.045]){
   const pts=profile.map(([y,r])=>[Math.sin(a)*(r+.032),y,Math.cos(a)*(r+.032)] as Point)
   pipe(nozzle,pts,.021,mat.teal,38,8)
 }
 anchor(nozzle,3,[-.85,-1.18,.71]);anchor(nozzle,7,[1.45,-1.46,.36])
 // Skirt return line, insulated downcomer, shutoff valves and instrument harness.
 for(const s of [-1,1]){
   const feed:Point[]=[[s*1.56,1.60,.08],[s*1.54,1.16,.26],[s*1.15,.91,.47],[s*1.07,.53,.38],[s*.87,.12,.25],[s*.94,-.48,.26],[s*1.34,-1.19,.29],[s*1.49,-1.49,.25]]
   const supply:Point[]=s>0?feed:[[-1.55,1.60,.09],[-1.53,1.18,.22],[-1.22,.98,.45],[-1.0,1.14,.57],[-.91,1.62,.51],[-.81,2.04,.41],[-.90,2.42,.28]]
   trace(lines,supply,.079,mat.satin,s<0?0x68c4ea:0x5ed6af);collars(lines,supply,.102,s>0?14:8,s<0?mat.blue:mat.teal,.035)
   for(let k=0;k<3;k++){
     const d=k*.062
     const pts:Point[]=[[s*(1.25+d),1.52,.12],[s*(1.36+d),1.19,.42],[s*(1.01+d),.99,.62],[s*(.93+d),.7,.66],[s*(.68+d),.45,.51],[s*(.43+d),.27,.36]]
     pipe(lines,pts,.018,k===2?mat.gold:mat.steel,40,8)
     const socket=part(lines,'Transducer socket',pts[5])
     rod(socket,[0,0,0],[-s*.093,-.029,-.063],.031,mat.gold,6)
     rod(socket,[-s*.093,-.029,-.063],[-s*.16,-.05,-.11],.025,mat.satin,10)
   }
   const valve=part(lines,'Isolation valve',[s*1.08,.83,.51])
   const hex=cyl(valve,.125,.21,[0,0,0],mat.gold,6);hex.rotation.z=.2*s
   rod(valve,[0,0,0],[0,.045,.16],.051,mat.light)
   ring(valve,.105,.021,[0,.05,.17],s<0?mat.blue:mat.orange,'z',TAU,32)
   for(let i=0;i<3;i++){const a=i/3*TAU;rod(valve,[0,.05,.17],[Math.cos(a)*.1,.05+Math.sin(a)*.1,.17],.011,mat.steel,6)}
   gauge(lines,[s*1.14,1.10,.60],.115)
   const cable:Point[]=[[s*1.32,2.57,-.36],[s*1.56,2.33,-.51],[s*1.89,1.47,-.42],[s*1.45,.76,.01],[s*.89,.44,.03]]
   braid(lines,cable,.040)
 }
 const returnLine:Point[]=[[1.46,-1.49,.2],[1.19,-1.07,.48],[.87,-.53,.47],[.64,-.11,.33],[.61,.17,.28],[.85,.53,.36],[1.23,1.02,.38],[1.23,1.58,.15],[.94,2.42,-.10]]
 trace(lines,returnLine,.046,mat.teal,0x7bebc5)
 const hotPath:Point[]=[[-.91,2.55,-.1],[-.62,2.75,-.04],[-.38,2.62,.09],[-.36,2.15,.31],[-.47,1.70,.38],[-.48,1.43,.34]]
 flows.push({curve:new T.CatmullRomCurve3(hotPath.map(q=>v(...q))),color:0xffa154})
 // The service panel, cable glands, clips and return elbow break the symmetry of the two feed trains.
 const electronics=part(lines,'Sensor terminal box',[1.48,.84,-.02])
 box(electronics,[.39,.46,.26],[0,0,0],mat.black)
 box(electronics,[.37,.43,.033],[0,0,.15],mat.satin)
 tag(electronics,'SENS  /  04',.29,.083,[0,.08,.17],'#363c3b')
 for(let k=0;k<4;k++){const x=(k-1.5)*.078
   cyl(electronics,.032,.10,[x,-.249,0],mat.gold,6)
   pipe(electronics,[[x,-.26,0],[x,-.38,.028],[x-.13,-.50,.11],[x-.31,-.43,.25]],.018,k%2?mat.dark:mat.rubber,20,7)
 }
 for(const x of [-.145,.145])for(const y of [-.167,.167]){const screw=cyl(electronics,.016,.018,[x,y,.175],mat.light,6);screw.rotation.x=Math.PI/2}
 const bypass:Point[]=[[-.91,2.74,-.19],[-.79,3.0,.00],[-.40,3.03,.20],[-.18,2.86,.26],[-.23,2.62,.23],[-.44,2.37,.27]]
 pipe(lines,bypass,.076,mat.steel,40,16);collars(lines,bypass,.089,8,mat.dark,.032)
 // The rear gantry is open toward the visitor. I-beams stand on bolted shoes above the trench.
 const baseY=-4.22
 function ibeam(a:Point,b:Point,w:number,d:number){
   const g=part(stand,'Rolled I-section');const start=v(...a),dir=v(...b).sub(start),len=dir.length()
   g.position.copy(start.addScaledVector(dir,.5));g.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize())
   box(g,[.065,len,d],[0,0,0],mat.dark)
   for(const z of [-1,1])box(g,[w,len,.048],[0,0,z*d*.5],mat.satin)
 }
 box(stand,[4.80,.18,2.94],[0,baseY-.03,-.21],mat.black)
 for(const z of [-1.55,1.18]){box(stand,[4.8,.20,.17],[0,baseY+.06,z],mat.satin);box(stand,[4.81,.033,.19],[0,baseY+.17,z],mat.light)}
 for(const s of [-1,1]){
   const x=s*2.03
   box(stand,[.70,.15,2.46],[x,baseY+.14,-.18],mat.dark)
   for(const z of [-1.08,.74]){
     box(stand,[.58,.14,.49],[x,baseY+.25,z],mat.steel)
     for(const a of [-1,1])for(const b of [-1,1])cyl(stand,.049,.056,[x+a*.216,baseY+.345,z+b*.164],mat.gold,6)
   }
   ibeam([x,baseY+.28,-1.03],[x,3.37,-1.03],.24,.28)
   ibeam([x,baseY+.33,.76],[x,-2.44,-1.0],.15,.16)
   ibeam([x,2.56,-1.03],[s*1.05,3.30,-1.03],.13,.14)
   for(const y of [-3.22,-1.85,-.30,1.22,2.64]){
     box(stand,[.30,.23,.041],[x,y,-.862],mat.dark)
     for(const dx of [-.105,.105])for(const dy of [-.073,.073]){
       const b=cyl(stand,.021,.035,[x+dx,y+dy,-.83],mat.edge,6);b.rotation.x=Math.PI/2
     }
   }
   // Balanced cable runs along the rear upright.
   for(let k=0;k<3;k++)rod(stand,[x+s*(.18+k*.035),-3.97,-1.1],[x+s*(.18+k*.035),2.98,-1.1],.018,k===2?mat.gold:mat.steel,8)
   rod(stand,[x,2.96,-1.02],[s*1.41,3.22,-.08],.087,mat.steel)
   for(let k=0;k<11;k++)box(stand,[.50,.035,.025],[x,baseY+.24,-1.34+k*.232],mat.light)
   tag(stand,s<0?'A–12':'B–12',.25,.075,[x,2.28,-.866],'#b9713a')
 }
 ibeam([-2.16,3.31,-1.03],[2.16,3.31,-1.03],.29,.31)
 for(const x of [-1.88,-1.35,-.68,0,.68,1.35,1.88]){
   box(stand,[.095,.19,.035],[x,3.30,-.854],mat.satin)
 }
 for(const s of [-1,1]){rod(stand,[s*.86,3.34,-1.02],[s*.60,3.39,.31],.08,mat.steel);rod(stand,[s*1.96,baseY+.25,-1.34],[s*1.02,-2.92,-1.34],.057,mat.satin)}
 ibeam([-1.99,-2.93,-1.34],[1.99,-2.93,-1.34],.11,.13)
 for(const s of [-1,1]){const plate=part(stand,'Upper gusset plate',[s*1.95,3.18,-.823])
   box(plate,[.37,.31,.036],[0,0,0],mat.dark)
   for(const x of [-.12,.12])for(const y of [-.095,.095]){const bolt=cyl(plate,.030,.042,[x,y,.025],mat.light,6);bolt.rotation.x=Math.PI/2}
 }
 for(let i=0;i<39;i++){
   const x=(i-19)*.086;const slat=box(stand,[.048,.09,2.42],[x,baseY+.075,-.19],mat.dark);slat.rotation.x=.04
 }
 const deflector=box(stand,[2.33,.1,1.65],[0,-3.99,-.27],mat.dark);deflector.rotation.x=.22
 for(let i=0;i<16;i++){const z=-.99+i*.094;box(stand,[2.31,.038,.029],[0,-3.93-(z+.27)*.22,z],mat.satin)}
 // Diagonal hazard enamel on the trench lips.
 for(const s of [-1,1])for(let k=0;k<8;k++){
   const stripe=box(stand,[.084,.093,.012],[s*(1.4+k*.113),baseY+.066,1.273],k%2?mat.black:mat.orange);stripe.rotation.z=-.24
 }
 tag(stand,'TEST STAND  /  012',1.15,.132,[0,baseY+.065,1.278],'#394146')
 // Count installed component groups before draw-call batching, excluding reference points and pivots.
 const assemblies:T.Group[]=[]
 for(const root of [stand,engine])root.traverse(o=>{
   if(o instanceof T.Group&&o!==root&&o.children.some(child=>child instanceof T.Mesh))assemblies.push(o)
 })
 const keepers=new Set<T.Object3D>([...buckets,...actuators.flatMap(a=>[a.shaft,a.sleeve]),plumeRoot])
 for(const bucket of buckets)batch(bucket,keepers)
 batch(stand,keepers)
 scene.attach(mount)
 const assemblyCount=assemblies.length
 return {stand,joint,engine,mount,rotors,sections,anchors,actuators,nozzle,liner,injector,plumeRoot,flows,assemblyCount,
   animate(t:number,p:number,sweep:number,speed:number){
     for(const [i,r] of rotors.entries())r.rotation.z=t*speed*(i?1:-1)
     for(const {group,delta} of sections)group.position.set(delta[0]*p,delta[1]*p,delta[2]*p)
     joint.rotation.z=sweep; joint.rotation.x=sweep*.17
     for(const {shaft,sleeve,sign} of actuators){
       const a=v(sign*1.42,3.22,-.07),b=v(sign*.83,1.87-3.04,.24).applyEuler(joint.rotation).add(v(0,3.04,0))
       const direction=b.clone().sub(a).normalize()
       sleeve.position.copy(a).addScaledVector(direction,.372)
       sleeve.quaternion.setFromUnitVectors(v(0,1,0),direction)
       const top=a.clone().addScaledVector(direction,.62)
       shaft.position.copy(top).lerp(b,.50);shaft.quaternion.copy(sleeve.quaternion)
       shaft.scale.y=top.distanceTo(b)/.854
     }
   }
 }
}
