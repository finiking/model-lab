import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { createArmour } from './armour'
import { createValley, inspectSector } from './valley'
import { createCosmos } from './cosmos'
import { createMechanics } from './mechanics'

const V=T.Vector3
export const sat=(x:number)=>Math.min(1,Math.max(0,x))
const grey=new T.Color(0xd7e1fa),azure=new T.Color(0x66afff),solar=new T.Color(0xffd39b)
const lightbox=()=>{
  const env=new T.Scene()
  env.background=new T.Color(.039,.052,.082)
  // HDR area emitters in an otherwise dark sky, photographed by the PMREM probe.
  for(const [x,y,z,w,h,r,g,b] of [
    [-8,4,2,12,3,5.4,2.6,.74],[-4,6,-5,10,2,3,1.35,.5],[0,8,1,16,7,.8,.9,1.1],
    [8,0,-3,6,9,.35,.82,1.55],[3,-7,-2,15,3,.27,.39,.63],[4,4,8,10,5,.7,.73,.73],
    [1,-2,8,15,.46,1.9,1.5,1.18],[9,1,2,2,8,1.34,1.14,.98]
  ]){
    const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(r,g,b)}))
    p.position.set(x,y,z);p.lookAt(0,0,0);env.add(p)
  }
  return env
}
export type Pose={position:number[],target:number[],up?:number[],fov?:number,roll?:number}
export type State={t:number, detail:number, explode:number, blue:number, night:number,
  yaw:number,pitch:number,zoom:number,pose?:Pose,surge:number,flight:number}
export function makeScene(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.info.autoReset=false
  const scene=new T.Scene()
  const environment=lightbox()
  const probe=new T.PMREMGenerator(renderer)
  scene.environment=probe.fromScene(environment,.03,.1,50,{size:128}).texture
  probe.dispose()
  environment.children.forEach(p=>{const m=p as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;m.material.dispose();m.geometry.dispose()})
  const cosmos=createCosmos()
  const armour=createArmour(renderer)
  const valley=createValley(renderer)
  const closure=createValley(renderer,true)
  const mechanics=createMechanics()
  const drum=new T.Group()
  drum.add(valley.group,armour.hull,armour.wings)
  scene.add(cosmos.mesh,drum,mechanics.hubs,mechanics.craft,mechanics.rings,mechanics.spine)
  const camera=new T.PerspectiveCamera(32,innerWidth/innerHeight,.1,3000)
  const sky=new T.HemisphereLight(0xfffaff,0x7b87a6,1.23)
  const key=new T.DirectionalLight(0xffd39b,3.1)
  key.position.set(-21,18,10)
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:3,far:57})
  key.shadow.normalBias=.018
  key.shadow.bias=-.00021
  key.shadow.radius=1.5
  drum.traverse(o=>{
    if(o instanceof T.Mesh){
      o.receiveShadow=true
      o.castShadow=true
    }
  })
  // A section plane removes the near wall in the external views. Restore its
  // contents only for an observer safely inside the habitat.
  drum.add(closure.group)
  const coverage={value:0}
  closure.group.traverse(o=>{
    o.castShadow=false
    if(!(o instanceof T.Mesh||o instanceof T.Points))return
    // Screen-door coverage preserves normal depth testing as the section
    // closes behind the observer. Fully covered pixels are unchanged.
    o.material.onBeforeCompile=(shader:T.WebGLProgramParametersWithUniforms)=>{
      shader.uniforms.wallCoverage=coverage
      shader.fragmentShader='uniform float wallCoverage;\n'+shader.fragmentShader.replace(
        /void\s+main\s*\(\s*\)\s*\{/,
        `void main(){
          float coverageNoise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(coverageNoise>=wallCoverage)discard;`)
    }
  })
  const rim=new T.DirectionalLight(0xb4d7ff,2)
  rim.position.set(5,1,-4)
  const sun=Array.from({length:4},(_,i)=>{
    const l=new T.PointLight(0xffefcf,74,13,2)
    l.position.set((i-1.5)*6.2,0,0)
    valley.group.add(l)
    return l
  })
  scene.add(key,rim,sky)
  const target=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4})
  const composer=new EffectComposer(renderer,target)
  const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.32,.4,.91)
  // Keep specular spikes on mirror facets from spilling into the valley.
  const filter=bloom.materialHighPassFilter
  filter.fragmentShader=filter.fragmentShader.replace('mix( outputColor, texel, alpha )','mix(outputColor,texel/(1.+.73*v),alpha)')
  const lens=new ShaderPass({
    uniforms:{tDiffuse:{value:null},pulse:{value:0},tick:{value:0},uBlue:{value:0},spread:{value:0}},
    vertexShader:`
      varying vec2 tex;
      void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 tex;uniform sampler2D tDiffuse;
      uniform float pulse, tick, uBlue, spread;
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec2 d=tex-.5;
        vec3 c=texture2D(tDiffuse,tex).rgb;
        vec3 streak=vec3(0);
        for(int i=1;i<=8;i++){
          float j=float(i);
          vec2 dx=vec2(.00062*j*j*spread,0);
          vec3 h=texture2D(tDiffuse,tex+dx).rgb+texture2D(tDiffuse,tex-dx).rgb;
          streak+=clamp(h-2.8,vec3(0.),vec3(4.))*(9.-j);
        }
        c+=streak*mix(vec3(1.,.76,.43),vec3(.53,.71,1.),uBlue)*(.00064+.0013*pulse);
        c*=1.-.48*dot(d,d);
        float grain=hash(gl_FragCoord.xy+mod(floor(tick*18.),500.)*7.)-.5;
        c+=grain*(.002+min(c,vec3(1.))*.054);
        gl_FragColor=vec4(max(c,vec3(.0005)),1.);
      }`
  })
  composer.addPass(new RenderPass(scene,camera))
  composer.addPass(bloom);composer.addPass(lens);composer.addPass(new OutputPass())
  function resize(){
    const w=innerWidth,h=innerHeight
    const dpr=Math.min(devicePixelRatio,Math.sqrt(2650000/(w*h)),2)
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
    composer.setPixelRatio(dpr);composer.setSize(w,h)
    camera.aspect=w/h
  }
  resize()
  const targets=[
    [armour.wings.children[0],-5.1,8,-.35],
    [armour.hull,-5.93,-6.68,1.31],
    [armour.hull,-6.26,-5.46,-4.02],
    [mechanics.craft.children[0],0,0,0],
    [valley.group,9.84,-2.8,-5.45],
    [mechanics.rings,29.49,5.37,-3.1],
    [mechanics.hubs.children[0],15.5,0,0],
    [mechanics.spine,8.61,0,0],
  ] as const
  const axis=new V(1,0,0)
  let hole={x:0,y:0,r:0}
  const aim=new V()
  function render(state:State){
    const {t,detail,explode,blue,night,yaw,pitch,zoom,pose,surge,flight}=state
    const aspect=camera.aspect,portrait=sat((1.41-aspect)/.68),wide=Math.max(1,aspect/1.94)
    sky.intensity=0.58-.35*night
    sky.color.copy(grey).lerp(azure,blue*.49+night*.56)
    key.color.copy(solar).lerp(azure,blue)
    key.intensity=(2.61+surge*1.8)*(1-.76*night)
    scene.environmentIntensity=.49-.36*night
    rim.intensity=1.12+blue*1.36-.54*night
    rim.color.set(0x9bc6fc).lerp(azure,blue*.86+night*.45)
    for(const l of sun)l.intensity=(23+surge*19)*(1-.988*night)
    const spin=t*.019
    const heading=Math.atan2(Math.sin(spin),Math.cos(spin))
    const track=(heading-.19*Math.sin(spin*2.24))*(1-explode)
    drum.rotation.x=(heading-.392)*(1-explode)
    // Deploy the habitat and bearing assemblies along the main axis with
    // enough perpendicular separation to inspect the inside of each layer.
    armour.hull.position.set(-13.14*explode,-2.42*explode,0)
    armour.hull.rotation.x=-2.04*explode
    armour.wings.children[0].position.set(-13.2*explode,5.66*explode,.6*explode)
    armour.wings.children[0].rotation.x=.19*explode
    armour.wings.children[1].position.set(-11.4*explode,-7.18*explode,-1.7*explode)
    valley.group.position.set(13.08*explode,13.5*explode,0)
    mechanics.spine.position.set(10.45*explode,-6.35*explode,.21*explode)
    armour.update(t,night,blue)
    valley.update(t,night,blue)
    mechanics.update(t,night,blue,surge,explode,flight,detail)
    mechanics.craft.rotation.x=track
    const hero=1-detail-explode
    const extFov=32
    const fit=Math.max(1,(1.55-.39*portrait)/aspect)
    const dist=(52.85*hero+108*explode)*32/(32-14*explode)*fit
    const eyedir=new V(.698,.183,.682).normalize().multiplyScalar(dist)
    const offset=eyedir.addScaledVector(new V(12.8,1.76,7.7),detail)
    const glide=Math.sin(.124*t)
    aim.set((-1.8-.84*glide)*detail,-.17*explode-(1.82+.24*glide)*detail,-2.95*detail)
    // A co-rotating observation platform keeps the cutaway in view on long visits.
    aim.applyAxisAngle(axis,track)
    offset.applyAxisAngle(new V(0,1,0),yaw+.195*surge)
    const right=new V(offset.z,0,-offset.x).normalize()
    offset.applyAxisAngle(right,-pitch-.064*surge)
    offset.applyAxisAngle(axis,track)
    offset.multiplyScalar(zoom*(1-.037*surge))
    camera.position.copy(aim).add(offset)
    camera.up.set(0,1,0).applyAxisAngle(axis,track)
    camera.fov=extFov+(63-extFov)*detail-14*explode
    const roll=.165*hero+.049*explode-.095*detail+.042*surge
    if(pose){
      camera.position.fromArray(pose.position)
      aim.fromArray(pose.target)
      camera.up.fromArray(pose.up||[0,1,0])
      camera.fov=pose.fov||32
    }
    const rEye=Math.hypot(camera.position.y,camera.position.z)
    coverage.value=sat((5.64-rEye)/.83)*sat((12.45-Math.abs(camera.position.x))/.55)*sat(1-explode*75)
    closure.group.visible=coverage.value>0
    if(closure.group.visible)closure.update(t,night,blue)
    camera.lookAt(aim)
    camera.rotateZ(pose?pose.roll||0:roll)
    camera.near=Math.max(.09,offset.length()*.004)
    if(pose)camera.near=.08
    camera.updateProjectionMatrix()
    const dx=(.138*(1-portrait)/wide-.016*portrait)*hero
    const dy=(-.052+.159*portrait)*hero-.021*explode
    if(!pose){
      camera.projectionMatrix.elements[8]=-2*dx
      camera.projectionMatrix.elements[9]=2*dy
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    }
    camera.updateMatrixWorld()
    const cx=(.5-(.244-.16*portrait)/wide)*hero-.16*explode+.827*detail-Math.sin(yaw)*.097-surge*.045
    const cy=(.589+.16*portrait)*hero+.48*explode+.884*detail+pitch*.075+surge*.04
    const radius=((.204-.075*portrait)*hero+.125*explode+.231*detail)*(1+.13*surge)*zoom**-.12
    hole={x:cx,y:1-cy,r:radius}
    cosmos.update(t,blue,night,surge,cx,cy,radius,aspect)
    lens.uniforms.tick.value=t
    lens.uniforms.uBlue.value=blue
    lens.uniforms.pulse.value=surge
    lens.uniforms.spread.value=1.77/aspect
    bloom.strength=.224+.079*surge+.036*night
    renderer.info.reset()
    composer.render(0)
  }
  function project(object:T.Object3D,x:number,y:number,z:number){
    const p=object.localToWorld(new V(x,y,z)).project(camera)
    return {x:.5+.5*p.x,y:.5-.5*p.y}
  }
  return {render,resize,renderer,inspect:()=>({
    cutaway:inspectSector(valley.group,false),infill:inspectSector(closure.group,true)
  }),metrics:()=>({
    camera:{position:camera.position.toArray(),target:aim.toArray(),fov:camera.fov,up:camera.up.toArray()},
    drawingBuffer:[canvas.width,canvas.height],hole,msaa:composer.renderTarget1.samples,
    hubRotation:mechanics.hubs.rotation.x,
    ...renderer.info.render, ...renderer.info.memory,rotation:drum.rotation.x,ringRotation:mechanics.rings.children[0].rotation.x,
    shuttles:mechanics.craft.children.length,bloomThreshold:bloom.threshold,
    anisotropy:renderer.capabilities.getMaxAnisotropy(),
    habitatArcDegrees:closure.group.visible?360:240,
    instances:[...valley.group.children,...(closure.group.visible?closure.group.children:[])].reduce((n,obj)=>n+((obj as T.InstancedMesh).count||0),0),
  }),cards:()=>targets.map(([o,x,y,z])=>project(o,x,y,z))}
}
