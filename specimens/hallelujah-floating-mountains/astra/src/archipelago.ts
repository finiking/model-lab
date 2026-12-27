import * as T from 'three'
import {V, TAU, Geometry, clamp, mix, rng, noise, fb, cliffMaps} from './terrain-math'
type Site=[number,number,number,number,number,number]
const sites:Site[]=[
  [-11,44,-16,21,69,.86],[43,33,-24,15,62,.92],[-85,20,29,23,71,.72],[98,23,16,20,61,.91],
  [-70,55,-95,9.5,85,.9],[-115,30,-129,24,67,.73],[86,62,-117,12,92,.78],
  [-29,39,-160,21,74,.80],[14,20,-158,6,36,.88],[132,29,-101,21,70,.81],
  [-154,41,-46,15,73,.88],[176,49,-159,22,91,.78],[-163,38,-220,26,107,.85],
  [-85,78,-255,14,104,.79],[-56,56,-331,24,103,.78],[35,78,-292,18,116,.72],
  [99,43,-255,23,100,.83],[208,54,-292,25,97,.7],[-207,65,-320,22,110,.82],
  [-47,12,-23,5.5,19,.76],[72,1,-50,5,16,.82],[151,14,38,12,53,.78]
]
function foliageDetail(){
  const random=rng(3411),cv=document.createElement('canvas');cv.width=cv.height=256
  const c=cv.getContext('2d')!;c.fillStyle='#49664a';c.fillRect(0,0,256,256)
  for(let i=0;i<6800;i++){
    const x=random()*256,y=random()*256,r=1+random()*3.5,angle=random()*Math.PI,v=65+random()*148
    c.fillStyle='rgb('+Math.round(v*.91)+','+Math.round(v)+','+Math.round(v*.76)+')'
    for(const dx of x<6?[0,256]:x>250?[0,-256]:[0])for(const dy of y<6?[0,256]:y>250?[0,-256]:[0]){
      c.beginPath();c.ellipse(x+dx,y+dy,r,r*.35,angle,0,TAU);c.fill()
    }
  }
  const tx=new T.CanvasTexture(cv);tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4;return tx
}
function treeGeometry(seed:number, palm:boolean){
  const random=rng(seed),g=new Geometry(),bark=new T.Color('#785940')
  const lean=(random()-.5)*.34,H=.85+random()*.25
  g.stem([V(),V(lean*.3,H*.55,0),V(lean,H,.05)],[.06,.043,.018],bark,5)
  if(palm){
    for(let j=0;j<12;j++){
      const a=j*2.399+.14*random(),d=V(Math.cos(a),0,Math.sin(a)),side=V(-d.z,0,d.x)
      const L=.58+random()*.5,base=V(lean,H,.05),col=new T.Color().setHSL(.215+random()*.085,.51,.19+random()*.13)
      let prev=base
      for(let k=1;k<=7;k++){
        const t=k/7,pt=base.clone().addScaledVector(d,L*t);pt.y+=.54*Math.sin(t*Math.PI*.96)-t*.18
        for(const sign of [-1,1]){
          const tip=pt.clone().addScaledVector(side,sign*.18*Math.sin(t*Math.PI+.14)).addScaledVector(d,.15)
          tip.y-=.075
          g.tri(g.point(prev,0,0,col),g.point(pt,0,0,col),g.point(tip,0,0,col))
        }
        prev=pt
      }
    }
  }else{
    for(let b=0;b<7;b++){
      const a=b*2.399+random()*.45,d=b===6?0:.23+random()*.55,y=H+(b===6?.21:random()*.30-.22),o=V(lean+Math.cos(a)*d,y,Math.sin(a)*d)
      g.stem([V(lean*.3,H*.48,0),V(o.x*.72,y*.72,o.z*.72),o],[.034,.026,.009],bark,4)
      const rad=.35+random()*.32,cc=new T.Color().setHSL(.244+random()*.084,.45+random()*.18,.17+random()*.117)
      const base=g.pos.length/3,spokes=10,phase=random()*TAU
      for(let k=0;k<4;k++)for(let j=0;j<spokes;j++){
        const ang=TAU*j/spokes+phase+(k%2)*.18,rr=[.035,.89,1,.07][k]*rad*(.83+.38*random())
        const c=cc.clone().multiplyScalar([.45,.63,1.05,1.32][k]*(.85+random()*.28))
        g.point(V(o.x+Math.cos(ang)*rr,o.y+[-.16,-.07,.047,.19][k]+random()*.085,o.z+Math.sin(ang)*rr),0,0,c)
        if(k){const q=base+k*spokes+j,nx=base+k*spokes+(j+1)%spokes;g.tri(q-spokes,q,nx);g.tri(q-spokes,nx,nx-spokes)}
      }
    }
  }
  return g.mesh()
}
function shapedProfile(t:number){
  const knots=[[0,.025],[.08,.14],[.2,.28],[.31,.4],[.46,.59],[.52,.65],[.63,.65],[.7,.82],[.8,.84],[.88,.99],[.94,1],[1,.86]]
  let j=1;while(j<knots.length-1&&t>knots[j][0])j++
  return mix(knots[j-1][1],knots[j][1],(t-knots[j-1][0])/(knots[j][0]-knots[j-1][0]))
}
export function buildArchipelago(scene:T.Scene){
  const maps=cliffMaps()
  const stone=new T.MeshStandardMaterial({...maps,vertexColors:true,normalScale:new T.Vector2(.82,.82),roughness:1,emissive:0x79deff,emissiveIntensity:0,side:T.DoubleSide})
  const plants=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,side:T.DoubleSide})
  const vineMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide})
  const wind={value:0},night={value:0},pulseAt={value:-100}
  vineMat.onBeforeCompile=(s)=>{
    Object.assign(s.uniforms,{uWind:wind,uNight:night,uPulse:pulseAt})
    s.vertexShader='uniform float uWind; varying vec3 vVine;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 wp=(modelMatrix*vec4(position,1.)).xyz; transformed.x+=.30*sin(wp.y*.09+wp.x*.04+uWind*.46); transformed.z+=.12*sin(wp.y*.16+uWind*.39);vVine=wp;')
    s.fragmentShader='uniform float uNight,uPulse,uWind;varying vec3 vVine;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat k=pow(.5+.5*sin(vVine.y*2.7+vVine.x*.41),5.);float wave=exp(-pow((length(vVine.xz)-max(0.,uWind-uPulse)*26.)/13.,2.))*step(0.,uWind-uPulse);totalEmissiveRadiance+=mix(vec3(.035,.54,1.),vec3(.63,.055,.96),.5+.5*sin(vVine.x*.24))*k*(uNight*.8+wave*2.5);')
  }
  const detail=foliageDetail()
  plants.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uWind:wind,uNight:night,uPulse:pulseAt,uLeaves:{value:detail}})
    s.vertexShader='varying vec3 vLeafWorld;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvLeafWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader='uniform sampler2D uLeaves;uniform float uNight,uWind,uPulse;varying vec3 vLeafWorld;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat leaf=texture2D(uLeaves,vLeafWorld.xz*.28+vLeafWorld.y*vec2(.19,.11)).g;diffuseColor.rgb*=mix(vec3(.52,.69,.65),vec3(1.25,1.43,1.06),smoothstep(.18,.84,leaf));').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat fringe=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);float spot=sin(vLeafWorld.x*.8+sin(vLeafWorld.z*.83))*cos(vLeafWorld.z*1.27+vLeafWorld.y*.64);float wave=exp(-pow((length(vLeafWorld.xz)-max(0.,uWind-uPulse)*26.)/13.,2.))*step(0.,uWind-uPulse);vec3 glow=mix(vec3(.025,.73,.83),vec3(.47,.037,.91),.5+.5*sin(vLeafWorld.x*.29));totalEmissiveRadiance+=glow*smoothstep(.05,.87,spot)*(.10+fringe)*(.75*uNight+3.*wave);')
  }
  const trees=[treeGeometry(21,false),treeGeometry(55,false),treeGeometry(77,true)]
  const random=rng(641),groups:T.Group[]=[],falls:{group:T.Group,lip:T.Vector3,source:T.Vector3,direction:T.Vector3,width:number,length:number,stepDrop:number,stepRun:number}[]=[]
  const fluorescent:{pos:T.Vector3,group:number}[]=[]
  const color=new T.Color(),white=new T.Color(1,1,1),dummy=new T.Object3D()
  let treeCount=0,vineCount=0
  for(let idx=0;idx<sites.length;idx++){
    const [x,y,z,r,height,aspect]=sites[idx],group=new T.Group();group.position.set(x,y,z);scene.add(group);groups.push(group)
    const seed=idx*7.3+4,phase=random()*TAU,lean=(random()-.46)*r*.87,tilt=(random()-.5)*r*.35
    const broad=(a:number)=>fb(Math.cos(a)*2.1+seed,Math.sin(a)*2.1+11)
    const crownHeight=(a:number)=>r*((broad(a)-.5)*.53+.048*Math.sin(3*a+phase))
    function wall(a:number,t:number){
      const c=Math.cos(a),s=Math.sin(a),large=broad(a)
      const long=noise(c*6.7+seed+.54*t,s*6.7+51+.76*t)
      const fine=fb(c*14.1+seed+1.57*t,s*14.1+30+1.4*t)
      const flute=(Math.pow(long,1.4)-.36)*.27+(fine-.5)*.21
      const strata=.018*Math.floor(4*Math.sin(t*(23+(idx%3)*4)+phase+1.6*c))+.025*Math.sin(t*75+c*3+.6*long)
      const asym=.80+.20*Math.sin(a+phase+t*2.8)+.13*Math.cos(2*a-phase+t*2);
      const rad=r*shapedProfile(t)*asym*(1+(large-.5)*.7+.08*Math.sin(3*a+phase)+flute+strata)
      return V(lean*(1-t)**1.55+c*rad, (t-1)*height+crownHeight(a)*(.35+.65*t)+.8*(long-.5),tilt*(1-t)+s*rad*aspect)
    }
    function cap(a:number,rr:number){
      const edge=wall(a,1);return V(edge.x*rr,edge.y*rr+r*.18*(1-rr*rr)+(noise(Math.cos(a)*rr*3+seed,Math.sin(a)*rr*3)-.5)*r*.08*(1-rr),edge.z*rr)
    }
    const g=new Geometry(),sides=idx<7?94:52,rows=idx<7?44:30
    for(let j=0;j<=rows;j++)for(let k=0;k<=sides;k++){
      const a=k/sides*TAU,t=j/rows,p=wall(a,t)
      const f=noise(Math.cos(a)*8+seed+t*.6,Math.sin(a)*8+12+t*.8)
      const exposure=.68+.37*t+.24*(f-.5)+.05*Math.sin(t*55+phase)
      color.setRGB(.68*exposure,.74*exposure,.72*exposure)
      const moss=clamp((t-.76)*2.6+(f-.5)*1.5)*.9
      color.lerp(new T.Color(.25,.50,.17),moss)
      g.point(p,k/sides*Math.max(2,r*.34),t*height/19,color)
      if(j&&k){const q=j*(sides+1)+k;g.tri(q-sides-2,q-1,q);g.tri(q-sides-2,q,q-sides-1)}
    }
    const start=g.pos.length/3
    for(let j=0;j<=9;j++)for(let k=0;k<=sides;k++){
      const p=cap(k/sides*TAU,1-j/9),v=fb(p.x*.30+seed,p.z*.30)
      color.setRGB(.22+v*.27,.38+v*.37,.11+v*.17)
      g.point(p,p.x/10,p.z/10,color)
      if(k&&j){const q=start+j*(sides+1)+k;g.tri(q-sides-2,q-1,q);g.tri(q-sides-2,q,q-sides-1)}
    }
    const rock=new T.Mesh(g.mesh(),stone);rock.castShadow=rock.receiveShadow=true;group.add(rock)
    // Exposed, detached columns taper into the roots of the crag.
    const fins=new Geometry()
    for(let i=0;i<(idx<7?55:27);i++){
      const a=random()*TAU,t=.22+random()*.72,p=wall(a,t)
      const L=height*(.07+.28*random()),rad=r*(.025+random()*.065)
      const ends=[p.clone().add(V(-Math.cos(a)*rad,-L,0)),p.clone().add(V(0,-L*.52,0)),p,p.clone().add(V(0,rad*.8,0))]
      fins.stem(ends,[rad*.055,rad*.58,rad,rad*.57],new T.Color(.66,.70,.67).multiplyScalar(.7+random()*.3),5+Math.floor(random()*3))
    }
    const talus=new T.Mesh(fins.mesh(),stone);talus.castShadow=true;talus.receiveShadow=true;group.add(talus)
    const positions:T.Matrix4[][]=[[],[],[]],vines=new Geometry()
    function plant(p:T.Vector3,kind:number,scale:number){
      dummy.position.copy(p);dummy.rotation.set((random()-.5)*.11,random()*TAU,(random()-.5)*.12);dummy.scale.set(scale*(.84+random()*.20),scale*(.88+random()*.31),scale);dummy.updateMatrix()
      positions[kind].push(dummy.matrix.clone());treeCount++
    }
    // Weathered buttresses share the crown's rock and carry little shelves of their own.
    const outcrops=new Geometry()
    function shelf(center:T.Vector3,rx:number,rz:number,h:number,depth:number,seed:number,taper=.77){
      const spokes=28,levels=13,offset=outcrops.pos.length/3
      for(let j=0;j<=levels;j++)for(let k=0;k<=spokes;k++){
        const t=j/levels,a=TAU*k/spokes,c=Math.cos(a),sn=Math.sin(a)
        let radius=t<.24?mix(.075,.96,t/.24):t>.77?mix(taper,.013,(t-.77)/.23):mix(1,taper,(t-.24)/.53)
        radius*=.83+.32*fb(c*4+seed,sn*4+t*.8)+.055*Math.sin(t*50+c)
        const py=center.y+mix(-depth,h,t)+(noise(c*3+seed,sn*3)-.5)*h*.22*radius
        const pt=V(center.x+rx*radius*c+.16*rx*(1-t),py,center.z+rz*radius*sn)
        const cc=t>.78?new T.Color(.27,.43,.21):new T.Color(.61,.65,.64).multiplyScalar(.79+noise(c*6+seed+t,sn*6)*.37)
        const q=outcrops.point(pt,k/spokes*2,t*(h+depth)/13,cc)
        if(j&&k){outcrops.tri(q-spokes-2,q-1,q);outcrops.tri(q-spokes-2,q,q-spokes-1)}
      }
    }
    const knobs=idx===0?6:idx<8?4:2
    for(let j=0;j<knobs;j++){
      const a=phase+j*.86,rr=.24+.08*j,o=cap(a,rr),rx=r*(.18+random()*.24),rz=rx*(.62+random()*.35)
      const hh=r*(.18+random()*.24)*(idx===0?1.62:1)
      shelf(o,rx,rz,hh,3,seed+j)
      for(let m=0;m<8;m++){
        const ar=random()*TAU,rad=random()*.61
        plant(o.clone().add(V(Math.cos(ar)*rx*rad,hh*(.92-.20*rad),Math.sin(ar)*rz*rad)),m%3,1+random()*1.6)
      }
    }
    const nTrees=Math.round(r*r*(idx<7?.60:.31))
    for(let j=0;j<nTrees;j++){
      const a=random()*TAU,rr=Math.sqrt(random())*.99,p=cap(a,rr),kind=random()<.18?2:Math.floor(random()*2)
      plant(p,kind,(.85+random()**1.7*2.5)*(idx<7?1:.94))
    }
    for(let j=0;j<(idx<7?11:4);j++){
      const a=phase+j*2.399+.22*random(),t=.58+random()*.29,p=wall(a,t),ledgeR=r*(.060+random()*.09)
      shelf(p,ledgeR*1.4,ledgeR,.52,ledgeR*1.55,seed+j+3)
      for(let l=0;l<4;l++)plant(p.clone().add(V((random()-.5)*ledgeR,.45,(random()-.5)*ledgeR)),random()<.60?2:1,.55+random()*1.12)
    }
    for(let j=0;j<r*.9;j++){
      const a=random()*TAU,t=.67+random()*.22,p=wall(a,t)
      if(random()>.25)plant(p,2,.8+random()*1.45)
    }
    for(let j=0;j<(idx<7?52:18);j++){
      const a=random()*TAU,p=wall(a,.85+random()*.13),L=height*(.13+random()**1.3*.76)
      const path:T.Vector3[]=[],rads:number[]=[],bend=random()*3+.4
      for(let k=0;k<=12;k++){
        const t=k/12,pt=p.clone().add(V(Math.sin(t*5+phase)*bend*t+.8*t,-t*L,Math.cos(t*4+a)*bend*t));path.push(pt);rads.push((.038+(.055+.11*random())*(1-t))*(1-t*.8))
        if(k%2===1&&idx<10)fluorescent.push({pos:pt,group:idx})
      }
      vineCount++;vines.stem(path,rads,new T.Color().setHSL(.22+random()*.08,.32,.095+random()*.10),4)
    }
    if(idx===0){
      // An asymmetric saddle joins the two hero crowns. Both ends penetrate the living cliffs.
      const B=new Geometry(),sections=44,ring=22
      const spine=(t:number)=>V(4+47*t,-4+11*Math.sin(t*Math.PI)-9*t+1.5*Math.sin(t*5),-1-8*t+3*Math.sin(t*Math.PI))
      for(let j=0;j<=sections;j++)for(let k=0;k<=ring;k++){
        const t=j/sections,a=TAU*k/ring,pt=spine(t),ridge=1+.15*Math.sin(5*a+.8*t)+.13*(noise(t*12,Math.cos(a)*7)-.5)
        const radius=(3.8+6*(2*t-1)**2+1.1*Math.sin(t*TAU+.4)**2)*ridge
        pt.y+=Math.cos(a)*radius*(Math.cos(a)>0?.78:1.17);pt.z+=Math.sin(a)*radius*1.04
        color.copy(white).multiplyScalar(.70+.25*noise(t*20,Math.sin(a)*8));if(Math.cos(a)>.5)color.lerp(new T.Color(.20,.47,.15),.8)
        const q=B.point(pt,t*4,k/ring*2,color)
        if(j&&k){B.tri(q-ring-2,q-1,q);B.tri(q-ring-2,q,q-ring-1)}
      }
      const bridge=new T.Mesh(B.mesh(),stone);bridge.castShadow=bridge.receiveShadow=true;group.add(bridge)
      for(let j=0;j<92;j++){const t=random(),p=spine(t);p.z+=(random()-.5)*5;p.y+=3.05;plant(p,random()<.4?2:0,1+random()*2)}
      for(let j=0;j<33;j++){
        const p=spine(random());p.z+=4;p.y-=1
        const n=6+random()*11,ps=Array.from({length:10},(_,k)=>p.clone().add(V(.6*Math.sin(k*.6),-k/9*n,.15*k)))
        vines.stem(ps,ps.map((_,k)=>.17-.015*k),new T.Color('#556437'),4);vineCount++
      }
    }
    const waterSpecs:Record<number,[number,number,number][]>={0:[[1.32,2.9,86],[1.59,.62,73]],1:[[1.75,2.25,90]],2:[[.58,2.2,62]],4:[[1.38,1.33,89]],6:[[1.65,1.4,98]],9:[[1.59,1.7,79]]}
    for(const [a,width,length] of waterSpecs[idx]??[]){
      const dir=V(Math.cos(a),0,Math.sin(a)),upper=cap(a,.90),lip=wall(a,.92)
      lip.addScaledVector(dir,1.25);lip.y=upper.y-.42
      const source=upper.clone().addScaledVector(dir,-2.0);source.y+=.12
      const stepped=width>2||idx===6,drop=stepped?7+width*1.8:0,run=stepped?2.6+width*.87:0
      const bed=lip.clone().addScaledVector(dir,-width*.65);bed.y-=.85
      shelf(bed,width*1.01,width*1.16,.91,3.1,seed+34)
      if(stepped){
        const ledge=lip.clone().addScaledVector(dir,1.7+run*.32);ledge.y-=drop+.94
        shelf(ledge,width*1.72,run*.94,1.1,4.4,seed+47)
        const plantPos=ledge.clone().add(V(-dir.z*width*1.22,1.03,dir.x*width*1.22))
        plant(plantPos,2,1.65);plant(plantPos.clone().add(V(.6,0,.2)),0,.9)
      }
      falls.push({group,source,lip,direction:dir,width,length,stepDrop:drop,stepRun:run})
    }
    const crags=new T.Mesh(outcrops.mesh(),stone);crags.castShadow=crags.receiveShadow=true;group.add(crags)
    for(let k=0;k<3;k++){
      const inst=new T.InstancedMesh(trees[k],plants,positions[k].length)
      positions[k].forEach((m,i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,new T.Color().setRGB(.78+random()*.25,.83+random()*.22,.72+random()*.25))})
      inst.castShadow=idx<7;inst.receiveShadow=true;group.add(inst)
    }
    group.add(new T.Mesh(vines.mesh(),vineMat))

  }
  const suspension=new Geometry()
  for(const [ia,ib,sag] of [[0,1,14],[0,19,14],[2,19,19],[1,20,12],[4,5,17],[6,9,23],[7,8,10]]){
    const a=groups[ia].position.clone(),b=groups[ib].position.clone(),dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz)
    a.add(V(dx/n*sites[ia][3]*.72,-4,dz/n*sites[ia][3]*.72));b.add(V(-dx/n*sites[ib][3]*.72,-4,-dz/n*sites[ib][3]*.72))
    for(let v=0;v<3;v++){
      const path=Array.from({length:39},(_,k)=>{const t=k/38;return a.clone().lerp(b,t).add(V(0,-(sag+v*1.2)*(Math.cosh(1.5)-Math.cosh((2*t-1)*1.5))/(Math.cosh(1.5)-1),v*.6+Math.sin(Math.PI*t)*v*.5))})
      suspension.stem(path,path.map(()=>v===0?.21:.10),new T.Color('#40513b'),5);vineCount++
    }
  }
  scene.add(new T.Mesh(suspension.mesh(),vineMat))
  return {falls,groups,fluorescent,treeCount,vineCount,update(time:number,dark:number,pulse:number){
    wind.value=time;night.value=dark;pulseAt.value=pulse;stone.emissiveIntensity=dark*1.2
    groups.forEach((g,i)=>{g.position.y=sites[i][1]+Math.sin(time*.13+i*1.7)*.33})
  }}
}
