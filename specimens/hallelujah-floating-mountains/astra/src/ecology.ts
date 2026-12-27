import * as T from 'three'
import {Pass} from 'three/addons/postprocessing/Pass.js'
import {V, TAU, Geometry, rng} from './terrain-math'
import type {buildArchipelago} from './archipelago'
import type {createAtmosphere} from './atmosphere'
type Land=ReturnType<typeof buildArchipelago>
type Air=ReturnType<typeof createAtmosphere>
const depthFade=`
uniform sampler2D uDepth;uniform vec2 uRes;uniform float uNear,uFar;varying float vDepth;
float soft(float width){float depth=texture2D(uDepth,gl_FragCoord.xy/uRes).x;float eye=uNear*uFar/(uFar-depth*(uFar-uNear));return smoothstep(-.08,width,eye-vDepth);}
`
function flyerGeometry(){
  const g=new Geometry(),ochre=new T.Color('#a87744'),navy=new T.Color('#283e44'),ivory=new T.Color('#baac82'),rust=new T.Color('#a85733')
  g.stem([V(0,.1,-1.56),V(0,.18,-.86),V(0,.11,-.45),V(0,.025,.03),V(0,-.02,.38),V(.02,-.04,1.15),V(.02,.055,1.91)],[.017,.105,.117,.175,.115,.045,.009],navy,8)
  g.stem([V(0,.21,-.83),V(0,.37,-.60),V(0,.46,-.5)],[.075,.046,.007],rust,5)
  for(const side of [-1,1]){
    const sections=[[.09,-.36,.53,.02],[.48,-.49,.40,.13],[.88,-.68,.21,.23],[1.19,-.74,.20,.26],[1.42,-.62,.31,.18],[1.83,-.42,.40,.11],[2.22,-.22,.47,.04],[2.59,.12,.56,.00],[2.77,.57,.59,-.025]]
    let prev:number[]=[]
    for(let j=0;j<sections.length;j++){
      const [x,front,back,y]=sections[j],cur:number[]=[]
      for(let i=0;i<=6;i++){
        const f=i/6,notch=j%2===0&&j>2?.18:0,col=i===0?ivory:i===1?navy:i===4&&j>1?ochre:rust
        cur.push(g.point(V(x*side,y+.10*Math.sin(Math.PI*f),front+(back-front)*f-notch*f**6),0,0,col))
        if(j&&i){g.tri(prev[i-1],cur[i-1],cur[i]);g.tri(prev[i-1],cur[i],prev[i])}
      }
      prev=cur
    }
    const tail=[V(side*.05,0,.45),V(side*.76,.05,.62),V(side*1.05,.02,1.11),V(side*.25,-.03,.91)]
    const q=tail.map(p=>g.point(p,0,0,ochre));g.tri(q[0],q[1],q[2]);g.tri(q[0],q[2],q[3])
  }
  return g.mesh()
}
export function createEcology(scene:T.Scene,camera:T.PerspectiveCamera,land:Land,air:Air){
  const fx=new T.Scene(),rand=rng(812)
  const u={uTime:air.uniforms.uTime,uNight:air.uniforms.uDark,uDepth:{value:air.depth},uRes:{value:new T.Vector2()},uNear:{value:camera.near},uFar:{value:camera.far},uNoise:air.uniforms.uNoise,uPulse:{value:-80},uFog:{value:(scene.fog as T.FogExp2).color},uCrest:air.uniforms.uCrest}
  const waterMaterial=new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,
    vertexShader:`uniform float uTime;varying vec2 vUv;varying float vDepth;varying vec3 vWorld;void main(){vUv=uv;vec3 p=position;p.x+=uv.y*(.23*sin(uv.y*12.+uTime*.65)+.12*sin(uv.y*24.-uTime*1.1+uv.x*2.));vec4 world=modelMatrix*vec4(p,1.);vWorld=world.xyz;vec4 mv=viewMatrix*world;vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:depthFade+`
      varying vec2 vUv;varying vec3 vWorld;uniform float uTime,uNight;uniform vec3 uFog;uniform sampler2D uNoise;
      void main(){float x=vUv.x,y=vUv.y;float bend=.018*sin(y*14.+uTime*.38+vWorld.z)+.009*sin(y*34.-uTime*.8);
      float streak=texture2D(uNoise,vec2((x+bend)*.27,(y*4.9-uTime*.84)*.014)).r;
      float fib=.5+.5*sin((x+bend)*136.+streak*7.);
      float rush=texture2D(uNoise,vec2(x*.068,(y*8.-uTime*1.48)*.033)).g;
      float edge=smoothstep(0.,.12,x+bend)*(1.-smoothstep(.84,1.,x+bend));float stream=smoothstep(.15,.92,streak*.79+fib*.23+rush*.12);
      float alpha=(.2+stream*.63+.13*(1.-y))*edge*(1.-smoothstep(.67,1.,y))*smoothstep(-43.,-30.,vWorld.y)*soft(1.4);
      vec3 col=mix(vec3(.46,.72,.72),vec3(1.28,1.39,1.30),stream*.8+rush*.2);
      col=mix(col,mix(vec3(.015,.35,.65),vec3(.24,1.47,1.95),stream),uNight);col=mix(uFog,col,exp(-vDepth*.0024));
      gl_FragColor=vec4(col,alpha);}
    `})
  const water:T.Mesh[]=[]
  land.falls.forEach((f,i)=>{
    const g=new T.PlaneGeometry(1,1,16,110),p=g.attributes.position
    const dir=f.direction,cross=V(dir.z,0,-dir.x)
    const at=(out:number,down:number)=>f.lip.clone().addScaledVector(dir,out).add(V(0,-down,0))
    const knots=[f.source,f.lip.clone(),at(.83,.42)]
    if(f.stepDrop){
      knots.push(at(1.55,3.1),at(1.85,f.stepDrop-.7),at(2.55,f.stepDrop),at(1.9+f.stepRun,f.stepDrop+.18),at(2.8+f.stepRun,f.stepDrop+1.3))
    }
    const base=f.stepRun+(f.stepDrop?3:1)
    knots.push(at(base+1,f.stepDrop+7),at(base+1.7,f.length*.60),at(base+3.5,f.length))
    const curve=new T.CatmullRomCurve3(knots)
    for(let j=0;j<p.count;j++){
      const uv=g.attributes.uv,x=uv.getX(j)-.5,y=1-uv.getY(j),pt=curve.getPointAt(y)
      const width=f.width*(1+y*.52+.13*Math.sin(y*12+i))
      pt.addScaledVector(cross,x*width+y*.35*Math.sin(y*7+i));pt.addScaledVector(dir,.095*Math.cos(x*14+i+y*9));pt.y+=.11*(1-y)*Math.cos(x*5)
      p.setXYZ(j,pt.x,pt.y,pt.z);uv.setY(j,y)
    }
    const mesh=new T.Mesh(g,waterMaterial);mesh.position.copy(f.group.position);mesh.frustumCulled=false;mesh.renderOrder=2;fx.add(mesh);water.push(mesh)
  })
  // In-world vapour billboards intersect the cataracts and dissipate in the moving cloud deck.
  const mistCount=land.falls.length*19+26,mg=new T.InstancedBufferGeometry()
  const plane=new T.PlaneGeometry(1,1);mg.index=plane.index;mg.attributes=plane.attributes
  const cent:number[]=[],size:number[]=[],phase:number[]=[]
  for(const f of land.falls)for(let i=0;i<19;i++){
    const t=i/18,h=f.group.position.y+f.lip.y,len=Math.max(10,h+39)
    cent.push(f.group.position.x+f.lip.x+f.direction.x*(3+f.stepRun)+(rand()-.5)*(2+t*14),h-len*(.76+.27*t),f.group.position.z+f.lip.z+f.direction.z*(3+f.stepRun)+(rand()-.4)*8)
    size.push(2+t*t*(8+rand()*8));phase.push(rand()*TAU)
  }
  for(let i=0;i<26;i++){cent.push((rand()-.5)*320,-35+rand()*7,-rand()*214);size.push(18+rand()*31);phase.push(rand()*TAU)}
  mg.instanceCount=mistCount;mg.setAttribute('aCenter',new T.InstancedBufferAttribute(new Float32Array(cent),3));mg.setAttribute('aSize',new T.InstancedBufferAttribute(new Float32Array(size),1));mg.setAttribute('aPhase',new T.InstancedBufferAttribute(new Float32Array(phase),1))
  const mist=new T.Mesh(mg,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`attribute vec3 aCenter;attribute float aSize,aPhase;uniform float uTime;varying float vDepth,vPhase;varying vec2 vUv;void main(){vUv=uv;vPhase=aPhase;vec3 c=aCenter+vec3(sin(uTime*.22+aPhase)*1.4,sin(uTime*.35+aPhase)*.8,0.);vec4 mv=viewMatrix*vec4(c,1.);mv.xy+=position.xy*aSize*vec2(1.4,.72);vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:depthFade+`uniform sampler2D uNoise;uniform float uTime;uniform vec3 uCrest;varying vec2 vUv;varying float vPhase;
    void main(){vec2 q=vUv*2.-1.;float d=dot(q,q);float n=texture2D(uNoise,(vUv*9.+vPhase*17.+vec2(uTime*.26,0.))/256.).r;float n2=texture2D(uNoise,(vUv*21.+vPhase*13.)/256.).g;float a=pow(max(0.,1.-d),1.7)*(.04+.21*n+.13*n2)*soft(4.);gl_FragColor=vec4(uCrest*1.06,a);}`}))
  mist.renderOrder=3;mist.frustumCulled=false;fx.add(mist)
  const positions:number[]=[],seeds:number[]=[],anchored:number[]=[]
  const spores=660
  for(let i=0;i<spores;i++){positions.push((rand()-.5)*220,-37+rand()*100,55-rand()*216);seeds.push(rand());anchored.push(0)}
  for(const f of land.fluorescent){if(rand()>.45)continue;const p=land.groups[f.group].position;positions.push(f.pos.x+p.x,f.pos.y+p.y,f.pos.z+p.z);seeds.push(rand());anchored.push(1)}
  for(let i=0;i<1400;i++){
    const idx=Math.floor(rand()*land.groups.length),g=land.groups[idx],tufts=g.children.filter(n=>n instanceof T.InstancedMesh) as T.InstancedMesh[]
    const im=tufts[Math.floor(rand()*tufts.length)],mt=new T.Matrix4();im.getMatrixAt(Math.floor(rand()*im.count),mt)
    const p=V().setFromMatrixPosition(mt).add(g.position);positions.push(p.x,p.y+.85+rand()*1.15,p.z);seeds.push(rand());anchored.push(1)
  }
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(positions,3));sg.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));sg.setAttribute('fixedSeed',new T.Float32BufferAttribute(anchored,1))
  const seedsMesh=new T.Points(sg,new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float uTime,uNight,uPulse;uniform vec2 uRes;attribute float seed,fixedSeed;varying float vDepth,vIntensity,vSeed,vFixed;void main(){vec3 p=position;vSeed=seed;vFixed=fixedSeed;
      if(fixedSeed<.5){p.y=mod(p.y+37.+uTime*(.22+seed*.42),100.)-37.;p.x+=sin(seed*52.+uTime*.23+p.y*.06)*2.3;p.z+=cos(uTime*.17+seed*71.)*1.4;}
      float wave=exp(-pow((length(p.xz)-max(0.,uTime-uPulse)*26.)/14.,2.))*step(0.,uTime-uPulse);vIntensity=(.12+uNight*.86+wave*2.7)*(.64+.36*sin(seed*55.+uTime*1.4));if(fixedSeed>.5)vIntensity*=uNight+wave;
      vec4 mv=viewMatrix*vec4(p,1.);vDepth=-mv.z;gl_Position=projectionMatrix*mv;gl_PointSize=clamp((fixedSeed>.5?.47:.78)*(1.+wave*.6)*uRes.y/max(1.,vDepth),1.3,28.);}`,
    fragmentShader:depthFade+`uniform float uNight;varying float vIntensity,vSeed,vFixed;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;float b=exp(-d*5.)*.55+exp(-d*29.)*1.8;
      vec3 col=mix(vec3(.17,.75,1.03),vec3(.81,.13,.93),smoothstep(.48,.96,vSeed));col=mix(vec3(1.,.82,.5),col,uNight*.9+.1);gl_FragColor=vec4(col,b*vIntensity*soft(.38)*exp(-vDepth*.003));}`}))
  seedsMesh.frustumCulled=false;seedsMesh.renderOrder=4;fx.add(seedsMesh)
  const flyerMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide})
  flyerMat.onBeforeCompile=s=>{s.uniforms.fTime=u.uTime;s.vertexShader='uniform float fTime;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat w=abs(position.x),phase=instanceMatrix[3].x*.034+instanceMatrix[3].z*.02;float a=(.22*sin(fTime*2.9+phase)+.12*sin(fTime*4.3+phase*.5))*smoothstep(.13,.95,w);transformed.y+=sin(a)*w+.12*w*sin(fTime*3.15+phase-w*.74);transformed.x*=cos(a);')}
  const count=30,flock=new T.InstancedMesh(flyerGeometry(),flyerMat,count)
  flock.frustumCulled=false;flock.castShadow=true;scene.add(flock)
  const routes=Array.from({length:count},(_,i)=>({s:i<6?1.28+rand()*.32:.55+rand()*.66,phase:[.77,2.72,5.1,4.05][i%4]+rand()*.36,lateral:(rand()-.5)*12,dy:(rand()-.5)*10,dz:(rand()-.5)*12}))
  const dummy=new T.Object3D()
  class EcologyPass extends Pass{
    constructor(){super();this.needsSwap=false}
    render(renderer:T.WebGLRenderer,_write:T.WebGLRenderTarget,read:T.WebGLRenderTarget){const auto=renderer.autoClear;renderer.autoClear=false;renderer.setRenderTarget(read);renderer.render(fx,camera);renderer.autoClear=auto}
  }
  return {pass:new EcologyPass(),spores,flyers:count,update(t:number,pulse:number,w:number,h:number){
    u.uRes.value.set(w,h);u.uPulse.value=pulse
    water.forEach((m,i)=>m.position.copy(land.falls[i].group.position))
    routes.forEach((r,i)=>{
      const a=r.phase+t*(.071+.002*(i%4)),b=2*a
      dummy.position.set(16+Math.sin(a)*63+r.lateral,17+Math.sin(b+.43)*9+r.dy,-12+Math.sin(b)*36+r.dz)
      const dx=Math.cos(a)*63,dy=Math.cos(b+.43)*18,dz=Math.cos(b)*72
      dummy.rotation.order='YXZ';dummy.rotation.set(Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(-dx,-dz),-.36*Math.sin(a)+.08*Math.sin(t+i))
      dummy.scale.setScalar(r.s);dummy.updateMatrix();flock.setMatrixAt(i,dummy.matrix)
    });flock.instanceMatrix.needsUpdate=true
  }}
}
