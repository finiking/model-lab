import * as T from 'three'
import {hullMaterials, flagshipParts, ringAssembly, smallHull} from './hull'
import {random} from './cosmos'

type Ship = {x:number,y:number,z:number,len:number,r:number,seed:number,hero:boolean}
const basis = new T.Object3D()
const common = `
attribute vec4 station;
attribute vec4 spec;
uniform float uTime,uDust,uBrake,uBoost,uPixel;
varying vec2 st;varying float phase;varying float weight;varying float hero;
`
function batch(g:T.BufferGeometry,ships:Ship[]){
  const b=new T.InstancedBufferGeometry()
  b.index=g.index
  for(const key of Object.keys(g.attributes))b.setAttribute(key,g.attributes[key])
  const loc:number[]=[],spec:number[]=[]
  for(const s of ships){loc.push(s.x,s.y,s.z,s.len);spec.push(s.r,s.seed,s.hero?1:0,0)}
  b.setAttribute('station',new T.InstancedBufferAttribute(new Float32Array(loc),4))
  b.setAttribute('spec',new T.InstancedBufferAttribute(new Float32Array(spec),4));b.instanceCount=ships.length
  return b
}
function driveFields(ships:Ship[]){
  const uniforms={uTime:{value:0},uDust:{value:1},uBrake:{value:0},uBoost:{value:0},uPixel:{value:800}}
  function ribbon(kind:'wake'|'drive'){
    const drive=kind==='drive'
    const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
      vertexShader:common+`
      void main(){
        st=uv;phase=spec.y; hero=spec.z;
        float L=station.w; float t=uv.x;
        vec3 origin=(modelMatrix*vec4(station.xyz,1.)).xyz;
        vec3 axis=vec3(1,0,0),back=origin-axis*L*.45;
        vec3 eye=normalize(cameraPosition-back+vec3(.00001));
        vec3 normal=cross(eye,axis); normal/=max(length(normal),.0001);
        float spread=${drive?'mix(.23,.016,t)':'(.25+.83*t)'}*spec.x;
        float z=-(viewMatrix*vec4(back,1.)).z;
        float px=max(.001,z)*uPixel;
        float halfWidth=max(spread,px*${drive?'1.04':'1.40'});
        weight=min(1.,spread/max(.001,halfWidth));
        vec3 p=back-axis*L*t*${drive?'(.46+.15*phase)':'(3.3+2.75*phase+.68*uBoost)'};
        p+=normal*((uv.y*2.-1.)*halfWidth);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader:common.replace('attribute vec4 station;','').replace('attribute vec4 spec;','')+`
      void main(){
        float t=st.x,v=abs(st.y*2.-1.);
        float sh=.94+.06*sin(uTime*1.45+phase*31.-t*4.);
        ${drive?`
        float core=exp(-v*v*15.);float mist=exp(-v*v*4.5);
        float axial=exp(-4.3*t)*(1.-smoothstep(.65,1.,t));
        vec3 col=mix(vec3(.31,.48,1.26),vec3(1.7,2.5,3.1),core*(1.-t));
        gl_FragColor=vec4(col,sh*(.73*core+.27*mist)*axial*min(1.,weight+.12)*(.82+.16*uBoost-.18*uBrake));`:`
        float flank=exp(-55.*(v-.48)*(v-.48));float veil=exp(-v*v*3.8);
        float start=smoothstep(.0,.12,t);
        float filament=.7+.3*sin(55.*t+phase*42.-uTime*.64+sin(t*30.+phase)*.53);
        float a=start*(1.-smoothstep(.14,1.,t))*(.35*veil+.65*flank)*(.65+.35*filament);
        vec3 col=mix(vec3(.24,.38,.63),vec3(.61,.67,.81),phase);
        gl_FragColor=vec4(col,a*sh*weight*uDust*(.24+.13*uBoost));`}
      }`
    })
    const emitters=drive?ships.flatMap(s=>{
      if(!s.hero)return [s]
      const scale=s.len/44.
      return [-1,0,1].map(side=>({...s,z:s.z+side*2.08*scale,r:s.r*(side===0?.22:.50)}))
    }):ships
    const mesh=new T.Mesh(batch(new T.PlaneGeometry(1,1,1,1),emitters),m);mesh.frustumCulled=false;mesh.renderOrder=3;return mesh
  }
  const shockMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:common+`varying float limb;void main(){
      st=uv;phase=spec.y;hero=spec.z;float t=uv.x,angle=uv.y*6.2831853,L=station.w;
      float r=spec.x*(.06+t*(1.52+uBrake*.36));
      vec3 radial=vec3(0.,cos(angle),sin(angle));
      vec3 pos=station.xyz+vec3(L*(.54+.07*uBrake-t*t*(.21+.05*uBrake)),0.,0.)+r*radial;
      vec4 world=modelMatrix*vec4(pos,1.);vec3 normal=normalize(vec3(1.,0.,0.)+radial*(t*L*.41/max(.01,spec.x*1.55)));
      limb=1.-abs(dot(normal,normalize(cameraPosition-world.xyz+vec3(.00001))));weight=1.;
      gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`uniform float uDust,uBrake,uTime,uBoost;varying vec2 st;varying float phase,limb,hero;
      void main(){
        float t=st.x;float ed=limb*limb*limb;
        float wave=.5+.5*cos(t*28.-uTime*.42+phase);float h=.95+.05*sin(uTime*(1.+2.*uBoost)+phase*8.);
        float envelope=(.14+.86*sin(t*2.65))*(1.-smoothstep(.67,1.,t));
        float concentrated=ed*ed*ed;
        float a=(.012+.29*mix(ed,concentrated,.67*uBrake))*(.80+.20*wave)*envelope;
        float rim=exp(-abs(t-.37)*65.)*.095*uBrake;
        a+=rim*(.16+.84*ed);
        a*=h*(uDust*(.115+.16*uBoost)+uBrake*1.18);
        vec3 c=mix(vec3(.39,.60,.91),vec3(.91,.91,1.28),uBrake);
        gl_FragColor=vec4(c,min(.82,a));}`
  })
  const shocks=[false,true].map(highDetail=>{
    const g=highDetail?new T.PlaneGeometry(1,1,32,96):new T.PlaneGeometry(1,1,7,24)
    const shock=new T.Mesh(batch(g,ships.filter(s=>s.hero===highDetail)),shockMat)
    shock.frustumCulled=false;shock.renderOrder=4
    return shock
  })
  return {uniforms,meshes:[ribbon('wake'),ribbon('drive'),...shocks]}
}

export const flagshipOrigin=new T.Vector3(-12,0,18)
export const probeOrigin=new T.Vector3(349,2,-17)
export function createFleet(renderer:T.WebGLRenderer,scene:T.Scene){
  const group=new T.Group();scene.add(group)
  const rng=random(17609), m=hullMaterials(renderer), parts=flagshipParts()
  const baseRings=[0,1,2].map(i=>ringAssembly(m,i))
  const rings:{mesh:T.Group,rate:number,angle:number}[]=[]
  const ships:Ship[]=[]
  const flags=[[...flagshipOrigin.toArray(),1],[68,5,-26,.84],[155,-5,14,.68]]
  for(const [j,[x,y,z,scale]] of flags.entries()){
    const obj=new T.Group();obj.position.set(x,y,z);obj.scale.setScalar(scale);group.add(obj)
    for(const k of Object.keys(parts) as (keyof typeof parts)[]){const mesh=new T.Mesh(parts[k],m[k]);mesh.castShadow=true;mesh.receiveShadow=true;obj.add(mesh)}
    baseRings.forEach((ring,i)=>{const clone=ring.clone(true);obj.add(clone);rings.push({mesh:clone,rate:(i%2?-1:1)*(.04+.009*i),angle:i*.84+j})})
    ships.push({x,y,z,len:44*scale,r:4.55*scale,hero:true,seed:rng()})
  }
  const heavy:Ship[]=[],escort:Ship[]=[]
  for(let row=0;row<25;row++)for(let level=0;level<4;level++)for(let file=0;file<10;file++){
    const f=(file-4.5)/4.5,edge=Math.abs(f), depth=row/24
    const x=329-row*12.1-edge*(7+depth*13)-level*1.56+(rng()-.5)*1.2
    const z=-18+f*(12+depth*101)+(level-1.5)*2.15+(row%2===0?1:-1)*.87
    const y=(level-1.5)*(4.8+depth*6.6)+edge*2.-depth*4.+(row%2)*.7
    const isHeavy=(file+level*3+row*7)%10<3,scale=(isHeavy?.74:.70)+rng()*.25,len=(isHeavy?8.9:4.6)*scale
    const s={x,y,z,len,r:(isHeavy?1.17:.55)*scale,hero:false,seed:rng()}
    ;(isHeavy?heavy:escort).push(s);ships.push(s)
  }
  for(const [list,cruiser] of [[heavy,true],[escort,false]] as [Ship[],boolean][]){
    const geom=smallHull(cruiser),len=cruiser?8.9:4.6
    const mesh=new T.InstancedMesh(geom,cruiser?m.armor:m.silver,list.length)
    const engine=new T.InstancedMesh(new T.BoxGeometry(.09,cruiser?.25:.13,cruiser?.82:.38),m.core,list.length)
    list.forEach((s,i)=>{
      basis.position.set(s.x,s.y,s.z);basis.scale.setScalar(s.len/len);basis.updateMatrix()
      mesh.setMatrixAt(i,basis.matrix);basis.position.x-=s.len*.491;basis.updateMatrix();engine.setMatrixAt(i,basis.matrix)
    })
    group.add(mesh,engine)
  }
  const effects=driveFields(ships);group.add(...effects.meshes)

  const profile:T.Vector2[]=[]
  // Rounded forward hemisphere, then a long tangent taper terminating in a single point.
  for(let i=0;i<=88;i++){const t=(1-Math.cos(Math.PI*i/88))*.5,r=.72*Math.sqrt(Math.max(0,1-Math.pow(2*t-1,2)))*Math.pow(t,1.32)*2.05;profile.push(new T.Vector2(r,(t-.49)*5.15))}
  const drop=new T.LatheGeometry(profile,128).rotateZ(-Math.PI/2)
  const chrome=new T.MeshStandardMaterial({color:0xf5f6ff,metalness:1,roughness:.015,envMapIntensity:1.42})
  // A mirror-smooth GGX highlight can exceed the FP16 colour range. Compress
  // only its high-energy shoulder before bloom while retaining the reflected sky.
  chrome.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float hottest=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      float shoulder=1.5+2.25*(1.-exp(-max(0.,hottest-1.5)/2.25));
      outgoingLight*=min(1.,shoulder/max(.00001,hottest));
      #include <opaque_fragment>`)
  }
  const haloG=new T.TorusGeometry(.44,.009,6,96).rotateY(Math.PI/2)
  const haloMat=new T.MeshBasicMaterial({color:0x93bce4,transparent:true,opacity:.48})
  const probes=[[0,0,0,1],[-6.6,2.12,-4.8,.69],[-9.1,-1.6,5.6,.64],[-17.8,2.48,1.9,.56]]
  for(const [x,y,z,s] of probes){
    const obj=new T.Group()
    obj.position.copy(probeOrigin).addScaledVector(new T.Vector3(x,y,z),.08)
    obj.scale.setScalar(s*.08)
    obj.add(new T.Mesh(drop,chrome))
    for(let i=0;i<2;i++){const halo=new T.Mesh(haloG,haloMat);halo.position.x=-2.53-i*.42;halo.scale.setScalar(1-i*.16);obj.add(halo)}
    // The observer shares the vanguard's inertial frame while the armada
    // keeps station behind it. The close shot changes distance, not probe scale.
    scene.add(obj)
  }
  return {count:ships.length, update(time:number,dust:number,brake:number,boost:number,pixel:number){
    group.position.x=.9*Math.sin(time*.037)
    for(const r of rings)r.mesh.rotation.x=r.angle+r.rate*time
    const u=effects.uniforms;u.uTime.value=time;u.uDust.value=dust;u.uBrake.value=brake;u.uBoost.value=boost;u.uPixel.value=pixel
  }}
}
