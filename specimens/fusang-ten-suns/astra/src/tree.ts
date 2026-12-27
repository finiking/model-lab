import * as T from 'three'
import {v, Batch, rng, tau, cos, sin, PI, abs, pow, type P} from './art'

export const perches=[
  [-14.05,11.2,1.8,1.01],[-11,16.1,-1,1.05],[-7.4,12.8,3.15,.91],
  [-6.19,18.58,.7,1.02],[-1.14,20.3,-1.38,1.07],[2.6,16.93,3.15,.99],
  [7.2,13.88,.25,1.02],[11.7,16.9,-2,1.09],[14.18,10.8,1.55,1.12]
]
const limbs:P[][]=[
  [[.7,6.3,0],[-2,7.45,0],[-4.9,7.37,1],[-7.4,8.61,1.1],[-11.95,8.95,1.65],[-13.46,9.58,1.85]],
  [[.3,8.3,0],[-2.48,10.86,-.6],[-4,12.7,-1.3],[-6,12.8,-2],[-8.5,13.93,-1.22],[-10.3,14.36,-1.26]],
  [[.3,8.2,1],[-1.9,8.96,1.85],[-3.41,10.32,2.4],[-6,10.83,3.25],[-6.94,11.42,3.16]],
  [[-.29,12.22,.14],[-1.8,13.46,.2],[-2.84,16.11,-.11],[-4.63,16.82,.26],[-5.71,17.3,.68]],
  [[.09,14.32,-.16],[1,15.9,-.7],[.5,17.1,-.55],[-.58,17.95,-.86],[-1.28,18.65,-1.21]],
  [[-.48,12.47,0],[.68,13.96,1.84],[2.42,14.77,2.66],[2.66,15.4,3.06]],
  [[-.48,9.13,0],[1.79,10.4,.2],[4.63,10.68,.25],[5.87,11.32,.4],[6.6,12.17,.41]],
  [[-.6,10.93,-.6],[2,12.97,-1.94],[5.35,13.8,-2.56],[7.5,14.6,-3],[10.62,14.93,-2.1],[11.4,15.38,-1.96]],
  [[.39,6.12,.1],[3,7.6,1.47],[6.75,7.9,1.36],[9.6,8.38,.5],[12.33,8.55,1.78],[13.82,9.08,1.75]]
]
export function createTree(scene:T.Scene,metal:T.MeshStandardMaterial,gold:T.MeshStandardMaterial){
  const rand=rng(18142),s=()=>rand()*2-1
  const bark=new Batch(),inlay=new Batch(),filigree=new Batch(),buds=new Batch()
  const crowns:{center:T.Vector3,size:number,tint:number}[]=[]
  function limb(coords:P[],radius:number,end:number,sides:number,style:number,pattern=false){
    const steps=(coords.length-1)*(style===2?9:style?5:3)
    const curve=new T.CatmullRomCurve3(coords.map(p=>v(...p)))
    const path=curve.getPoints(steps),phase=rand()*6
    const radii=path.map((p,i)=>{
      const t=i/steps
      const r=end+(radius-end)*Math.pow(1-t,.98)
      return r*(1+sin(phase+t*19)*.057+sin(t*37+1.7*phase)*.03)
    })
    const {get,frames}=bark.sweep(path,radii,sides,style?1:0,phase)
    if(style){
      const count=style===2?13:5
      for(let j=0;j<count;j++){
        const a=(j+s()*.18)*tau/count+phase
        const r=style===2?.19+rand()*.26:.075+rand()*.125
        const winding=(i:number)=>a-frames[i].f+.12*sin(i/steps*9+a*5)
        const strand=path.map((_,i)=>get(i,winding(i),-r*radii[i]*.46))
        bark.sweep(strand,radii.map(f=>f*r),style===2?9:6,.58,a)
        if(rand()<.61||pattern){
          const points=path.map((_,i)=>get(i,winding(i)+r*.25,r*radii[i]*.62))
          const weight=(style===2?.032:.019)*(.5+rand())
          ;(j%2?filigree:inlay).tube(points,weight,4,weight*.29)
        }
      }
      // Broken angular inlays wander along the bronze grain between star studs.
      for(let j=0;j<(style===2?21:pattern?7:3);j++){
        const a=j*tau/(style===2?21:7)+phase
        let angle=a
        let i=Math.floor(rand()*.34*steps)
        const pts:T.Vector3[]=[]
        while(i<steps-1){
          if(rand()<.23){
            angle+=(rand()<.5?1:-1)*(.08+rand()*.15)
            pts.push(get(i,angle-frames[i].f,.035))
          }
          const p=get(i,angle-frames[i].f,.03)
          pts.push(p)
          if(rand()<.125){
            buds.ball(p,style===2?.053:.032)
            if(rand()<.4)filigree.tube([p,get(i,angle-frames[i].f+.21,.05)],.012)
          }
          i++
        }
        inlay.tube(pts,(style===2?.026:.014)*(.45+rand()),4,.005)
      }
    }
    return curve
  }
  // Main flare, heartwood, secondary spiralling trunks.
  limb([[0,-1,0],[0,1.45,0],[-.54,3.1,.15],[-.05,4.86,-.3],[.68,6.58,-.24],[.55,7.46,.11],[-.58,10,.11],[-.61,11.82,0],[.46,13.91,-.28],[.08,15.43,-.43],[.21,17.06,-.53]],2.55,.45,55,2,true)
  for(let k=0;k<16;k++){
    const a=tau*(k+rand()*.33)/16,spread=4+rand()*4.8
    const y=3.9+rand()*3.63
    const coords:P[]=[]
    for(const [d,h,off] of [[.45,y,.92],[1.45,y*.69,.61],[2.04,y*.48,.28],[spread*.48,y*.36,.12],[spread*.77,1.9+s()*.66,0],[spread*.94,.6,-.12],[spread,-.99,-.13]]){
      coords.push([cos(a+off)*d,h,sin(a+off)*d])
    }
    const root=limb(coords,.77+rand()*.6,.105+rand()*.24,16,1)
    for(let j=0;j<3;j++){
      const p=root.getPoint(.31+.36*rand()),q=p.clone().add(v(s()*.97,-.19,s()*.66))
      const r=q.clone().add(v(s()*1.23,-.92,s()*1.32))
      limb([p.toArray(),q.toArray(),r.toArray(),[r.x+s(),-.5,r.z+s()]],.24+rand()*.17,.01,7,0)
    }
  }
  for(let j=0;j<5;j++){
    const a=tau*j/5
    const path:P[]=[[2,1],[1.8,3],[1.49,5.8],[1.12,7.8],[1.13,9.8],[.9,11.42],[.32,14.7]].map(([r,y])=>[r*sin(a+y*.35)+sin(y-5)*.49,y,r*cos(a+y*.35)])
    limb(path,.88,.1,12,1)
  }
  // Fine, bifurcating anchor roots wind down the flanks of the reef.
  const rootRand=rng(3466)
  for(let k=0;k<36;k++){
    const a=k*tau/36,reach=4.35+rootRand()*3.86,height=3.87+rootRand()*2.6
    const width=.135+rootRand()*.32,phase=rootRand()*tau
    const controls:T.Vector3[]=[]
    for(let j=0;j<=8;j++){
      const t=j/8,d=1.24+(reach-1.24)*t,u=a+.93*(1-t)*(1-t)+sin(phase+7*t)*.125
      controls.push(v(cos(u)*d,height*pow(1-t,1.91)+(.84+sin(t*9+phase)*.53)*sin(t*PI)-pow(t,12)*.84,sin(u)*d))
    }
    const cord=new T.CatmullRomCurve3(controls).getPoints(26)
    const {get}=bark.sweep(cord,cord.map((_,i)=>.026+width*pow(1-i/26,.84)),9,.78,phase)
    for(let j=0;j<3;j++){
      const edge=cord.map((_,i)=>get(i,phase+j*tau/3+sin(i*.31)*.31,.009))
      ;(j===1?filigree:inlay).tube(edge,.022,4,.005)
      if(j===2)buds.ball(edge[9+Math.floor(rootRand()*10)],.043)
    }
  }
  function prune(p:T.Vector3){
    for(const [x,y,z,r] of perches){
      if(p.z<z-.05)continue
      const dx=p.x-x,dy=p.y-y
      if(dx*dx+dy*dy<r*r*1.24)p.y=y-Math.sqrt(1.28*r*r-dx*dx)
    }
    return p
  }
  // Cloud-pruned canopies break up the horizontal strata of each major bough.
  function spray(p:T.Vector3,dir:number,length:number,rise:number,depth:number,size:number,tint:number){
    const q=p.clone().add(v(dir*length*.43,rise*.12+.12,depth*.6))
    const a=p.clone().add(v(dir*length*.7,rise*.6+.21,depth*.77))
    const b=p.clone().add(v(dir*length,rise,depth))
    const twig=limb([p.toArray(),prune(q).toArray(),prune(a).toArray(),prune(b).toArray()],size*.162,.024,7,0)
    crowns.push({center:b,size,tint})
    for(let j=0;j<5;j++){
      const branch=twig.getPoint(.33+rand()*.67)
      const sign=s()
      const tip=branch.clone().add(v(size*(sign*.98+.47*dir),size*(.22+rand()*.74),s()*size))
      const mid=branch.clone().lerp(tip,.58).add(v(dir*s()*.34,-rand()*.24,s()*.26))
      bark.tube([branch,prune(mid),prune(tip)],size*.075,4,.016)
      if(j<3)crowns.push({center:tip,size:size*(.38+.35*rand()),tint:tint+s()*.14})
      const last=tip.clone().add(v(size*dir*.6,rand()*.49,s()*.48))
      bark.tube([mid,prune(tip.clone().lerp(last,.63)),prune(last)],.04,4,.006)
    }
  }
  perches.forEach(([x,y,z,r],idx)=>{
    const dir=x<0?-1:1
    const base=v(x,y-r+.04,z)
    const branch=limb([...limbs[idx],base.toArray()],Math.min(.98,.55+abs(x)*.035),.17,21,1,true)
    for(let j=0;j<8;j++){
      const a=j*tau/8
      const claw=[-.27,-.05,.23,.59].map((h,i)=>base.clone().add(v(cos(a)*r*[.05,.56,.78,.982][i],h*r,sin(a)*r*[.05,.56,.78,.982][i])))
      filigree.tube(claw,.098,6,.014)
      buds.ball(claw[3],.047)
    }
    for(let j=0;j<2;j++){
      const rr=r*(j?.84:.58)
      const loop=Array.from({length:41},(_,l)=>base.clone().add(v(cos(tau*l/40)*rr,j?.195:-.07,sin(tau*l/40)*rr)))
      filigree.tube(loop,.041,5)
    }
    const tint=rand()
    spray(branch.getPoint(.73),dir,2.24+rand()*1.39,.57+rand()*.55,s()*1.19,1.29,tint)
    spray(branch.getPoint(.83),dir,1.36+rand()*.75,.12,-1.44,1.19,rand())
    spray(branch.getPoint(.72),-dir,1.04+rand()*.92,.84+rand()*.51,s()*1.75,1.18,rand())
    for(let j=0;j<4;j++){
      const p=branch.getPoint(.23+j*.115)
      const len=1.03+rand()*2.44
      spray(p,dir,len,.6+rand()*1.67,(j%2?-1:1)*(1.08+rand()*1.87),.73+rand()*.76,rand())
    }
    if(idx===0||idx===8||idx===1||idx===7){
      const p=branch.getPoint(.52)
      const q=p.clone().add(v(4*dir,1.01,-1.45)),a=q.clone().add(v(dir*2.28,.8,-1.85)),b=a.clone().add(v(dir*1.32,1.1,-.04))
      limb([p.toArray(),q.toArray(),a.toArray(),b.toArray()],.39,.05,11,1)
      spray(q,dir,2.43,.45,1.2,1.54,rand())
      spray(a,dir,2.13,1.01,.36,1.23,rand())
      spray(b,-dir,.97,.87,.29,.91,.8)
    }
  })
  for(let j=0;j<8;j++){
    const h=7.4+rand()*8.9,dir=j%2?-1:1
    const rear=limb([[0,h,0],[dir,h+.96,-2],[3.1*dir,h+1.13,-4.5],[(3.99+rand()*3)*dir,h+2.74,-6]],.58,.094,11,1)
    for(let i=0;i<4;i++)spray(rear.getPoint(.37+i*.19),dir,.82+rand()*3,.8+rand()*1.4,s()*1.3,1.4,rand())
  }
  // Small votive pendants hung between the twigs.
  crowns.forEach(({center:p,size})=>{
    if(size<.65||rand()>.47)return
    const end=p.clone().add(v(s()*.15,-.67-rand()*2.52,0))
    filigree.tube([p,end],.009,3)
    for(let i=0;i<3;i++)buds.ball(end.clone().add(v(0,i*.13,0)),i===0?.053:.025)
    if(rand()<.55){
      const loop=Array.from({length:17},(_,l)=>end.clone().add(v(cos(tau*l/16)*.089,sin(tau*l/16)*.13,0)))
      filigree.tube(loop,.013,3)
      inlay.tube([end.clone().add(v(0,-.18,0)),end.clone().add(v(.03,-.45,0))],.015,3,.004)
    }
  })
  const flowing={value:0},incandescence={value:new T.Color()}
  const bronze=metal.clone()
  bronze.onBeforeCompile=(shader)=>{
    shader.uniforms.flowing=flowing
    shader.uniforms.incandescence=incandescence
    shader.fragmentShader='uniform float flowing; uniform vec3 incandescence;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 q=vMapUv*6.2831853;
      float f=q.x*2.+sin(q.y*.56+sin(q.x*2.))*.71+sin(q.y*4.+q.x*3.)*.073;
      float seam=abs(sin(f));
      float intensity=1.-smoothstep(.006,.059+min(.21,fwidth(f)*.21),seam);
      float spark=smoothstep(.15,.86,sin(q.y*1.67-flowing*.49+cos(q.x*2.)));
      totalEmissiveRadiance+=incandescence*(intensity+.088*exp(-seam*6.))*spark*spark;
    `)
  }
  bark.add(scene,bronze,true)
  const shine=new T.MeshBasicMaterial({color:new T.Color(3.3,1.26,.144)})
  const dots=new T.MeshBasicMaterial({color:new T.Color(5,2.7,.53)})
  inlay.add(scene,shine)
  filigree.add(scene,gold)
  buds.add(scene,dots)

  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute([0,0,0, -.35,.38,0, 0,.49,.135, .35,.38,0, .06,1,.02],3))
  geom.setIndex([0,2,1,0,3,2,1,2,4,2,3,4])
  geom.computeVertexNormals()
  const leavesMat=new T.MeshStandardMaterial({side:T.DoubleSide,metalness:.37,roughness:.48,emissive:0x000000})
  const uTime={value:0},uShift={value:0}
  leavesMat.onBeforeCompile=(shader)=>{
    shader.uniforms.leafTime=uTime
    shader.uniforms.leafShift=uShift
    shader.vertexShader='uniform float leafTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float n=leafTime*1.41+instanceMatrix[3].x*1.85+instanceMatrix[3].z*2.44;
      transformed.x+=.145*position.y*sin(n);
      transformed.z+=.155*position.y*cos(n*1.41);
    `)
    shader.fragmentShader='uniform float leafShift;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.19,.13,.092);
      totalEmissiveRadiance+=vec3(.04,.36,.51)*diffuseColor.g*leafShift;
    `)
  }
  const leaves=new T.InstancedMesh(geom,leavesMat,crowns.reduce((n,c)=>n+Math.ceil(4+c.size*6)*Math.ceil(9+c.size*13),0))
  let ix=0
  const dummy=new T.Object3D(),col=new T.Color()
  const palettes=[
    [0x6d1b12,0xb83613,0xf85b0c,0xfb8b1d,0xffce48],
    [0x86451c,0xcf6f17,0xf1a027,0xfbd355,0xffef98],
    [0x064c4a,0x138474,0x37b596,0x91c277,0xfad35d],
    [0x711325,0xba1d12,0xeb3519,0xfb6531,0xffad32]]
  for(const {center,size,tint} of crowns){
    const pal=palettes[tint<.34?0:tint<.55?1:tint<.82?2:3]
    const patches=Math.ceil(4+size*6)
    for(let j=0;j<patches;j++){
      const an=rand()*tau,rr=sqrtRand()*size
      const top=v(cos(an)*rr*1.07,(.42-.48*rr/size+s()*.16)*size,sin(an)*rr*.83).add(center)
      const hue=s()*.75
      for(let k=0;k<Math.ceil(9+size*13);k++){
        const a=rand()*tau,d=sqrtRand(),b=rand()
        dummy.position.copy(top).add(v(cos(a)*d*.56,(b-d*.7)*.41,sin(a)*d*.48).multiplyScalar(size))
        for(const [x,y,z,r] of perches){
          if(dummy.position.z<z)continue
          const dx=dummy.position.x-x,dy=dummy.position.y-y
          if(dx*dx+dy*dy<r*r*1.3)dummy.position.y=y-r*(.92+rand()*.23)
        }
        dummy.rotation.set(s()*.89+.44,a,(.42+rand()*1.22)*(rand()<.5?1:-1),'YXZ')
        const f=(.102+rand()*.218)*(.55+size*.53)
        dummy.scale.set(f*(.39+rand()*.46),f,f)
        dummy.updateMatrix()
        leaves.setMatrixAt(ix,dummy.matrix)
        const l=Math.max(0,Math.min(4,Math.floor(.22+(b*.54+rand()*.46)*4+(.45-rr/size)+hue)))
        col.setHex(pal[l]).multiplyScalar((.55+rand()*.5)*(rand()<.07?2.8:1))
        leaves.setColorAt(ix++,col)
      }
    }
  }
  function sqrtRand(){return Math.sqrt(rand())}
  leaves.count=ix
  leaves.receiveShadow=true
  scene.add(leaves)
  return (time:number,mood:number)=>{
    flowing.value=time
    incandescence.value.setHex([0xff821b,0xff4a09,0x2ee5ff][mood]).multiplyScalar(1.92)
    shine.color.setRGB(...([ [3.4,1.29,.125],[4.4,.29,.032],[.28,2.38,3.66] ][mood] as P))
    uTime.value=time;uShift.value=mood===2?1:0
  }
}
