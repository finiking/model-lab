import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { makeCamera } from './model'
import { MechanicalAudio } from './audio'

export type Phase='idle'|'advancing'|'ready'|'exposing'|'empty'
export type MachineState={phase:Phase;frame:number;partial:number}
export const INITIAL_STATE:MachineState={phase:'idle',frame:1,partial:0}
const clamp=T.MathUtils.clamp
const ease=(x:number)=>x*x*(3-2*x)
function lightStudio(renderer:T.WebGLRenderer){
  const w=512,h=256,data=new Float32Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h
    let lum=.105+.21*v
    const panel=(cx:number,cy:number,rx:number,ry:number,power:number)=>{
      const dx=Math.min(Math.abs(u-cx),1-Math.abs(u-cx))/rx,dy=(v-cy)/ry
      return power/(1+Math.pow(Math.max(dx,Math.abs(dy)),18))
    }
    lum+=panel(.19,.67,.085,.13,3.6)+panel(.62,.77,.16,.08,4.0)+panel(.91,.51,.029,.28,3.0)+panel(.38,.52,.065,.19,1.7)
    lum*=1-.89*panel(.48,.43,.07,.11,1)
    const p=(j*w+i)*4;data[p]=lum*1.035;data[p+1]=lum*1.012;data[p+2]=lum*.965;data[p+3]=1
  }
  const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  const gen=new T.PMREMGenerator(renderer),target=gen.fromEquirectangular(env)
  gen.dispose();env.dispose();return target
}
function shadowTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=256
  const ctx=c.getContext('2d')!;ctx.scale(2,1)
  const grad=ctx.createRadialGradient(128,128,5,128,128,125)
  grad.addColorStop(0,'rgba(54,48,33,.54)');grad.addColorStop(.40,'rgba(61,53,38,.35)')
  grad.addColorStop(.70,'rgba(70,63,45,.14)');grad.addColorStop(1,'rgba(75,66,48,0)')
  ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);return new T.CanvasTexture(c)
}
export function createInstrument(host:HTMLDivElement, audio:MechanicalAudio, report:(state:MachineState)=>void, markers:(points:{x:number,y:number,visible:boolean}[])=>void, interact:()=>void){
  const scene=new T.Scene()
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.setClearColor(0x000000,0)
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
  host.appendChild(renderer.domElement);const canvas=renderer.domElement
  canvas.setAttribute('aria-label','Interactive transparent rangefinder camera. Drag to rotate and scroll to zoom.')
  const env=lightStudio(renderer);scene.environment=env.texture
  const model=makeCamera();scene.add(model.body)
  const hemi=new T.HemisphereLight(0xfffaed,0x514e46,.83);scene.add(hemi)
  const key=new T.DirectionalLight(0xfff4df,2.20);key.position.set(-4,7,5);scene.add(key)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5
  key.shadow.camera.near=.1;key.shadow.camera.far=20;key.shadow.bias=-.00025;key.shadow.normalBias=.012
  model.body.traverse(o=>{if(o instanceof T.Mesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true}})
  const fill=new T.DirectionalLight(0xe9f1ff,1.3);fill.position.set(5,3,-2);scene.add(fill)
  const shadow=new T.Mesh(new T.PlaneGeometry(9.3,4.5),new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,opacity:.92,depthWrite:false,toneMapped:false}))
  shadow.rotation.x=-Math.PI/2;shadow.position.set(.30,-1.62,.22);scene.add(shadow)
  const cam=new T.PerspectiveCamera(27,1,.05,100)
  const controls=new OrbitControls(cam,canvas)
  controls.enableDamping=true;controls.dampingFactor=.09;controls.enablePan=false
  controls.rotateSpeed=.73;controls.zoomSpeed=.83;controls.minDistance=3.75;controls.maxDistance=26
  controls.minPolarAngle=.10;controls.maxPolarAngle=Math.PI-.1
  const defaultDir=new T.Vector3(4.55,4.35,12.6).normalize(),center=new T.Vector3(0,.03,.18)
  let w=0,h=0,baseDist=12,hasMoved=false
  let flight:{start:T.Vector3;end:T.Vector3;look:T.Vector3;target:T.Vector3;time:number}|null=null
  const resize=()=>{
    const rect=host.getBoundingClientRect();w=rect.width;h=rect.height
    if(!w||!h)return
    renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
    baseDist=Math.max(5.10,7.70/cam.aspect)/(2*Math.tan(T.MathUtils.degToRad(13.5)))
    controls.maxDistance=Math.max(26,baseDist*1.7)
    if(!hasMoved){cam.position.copy(defaultDir).multiplyScalar(baseDist).add(center);controls.target.copy(center);controls.update()}
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize()
  function fly(dir:T.Vector3,look:T.Vector3,distance:number){
    flight={start:cam.position.clone(),end:dir.normalize().multiplyScalar(distance).add(look),look:controls.target.clone(),target:look,time:performance.now()}
  }
  const reset=()=>{hasMoved=false;fly(defaultDir.clone(),center.clone(),baseDist)}
  function focus(index:number){
    hasMoved=true
    const looks=[new T.Vector3(-1.52,-.11,.52),new T.Vector3(.13,-.19,1.38),new T.Vector3(2.05,-.12,-.12),new T.Vector3(0,-.24,-.35)]
    const dirs=[new T.Vector3(-.22,.15,1),new T.Vector3(.07,.065,1),new T.Vector3(.63,.18,.91),new T.Vector3(-.27,.17,-1)]
    fly(dirs[index],looks[index],Math.max(6.2,6.5/cam.aspect))
  }
  const startOrbit=()=>{hasMoved=true;flight=null;interact()}
  controls.addEventListener('start',startOrbit)
  let state:MachineState={...INITIAL_STATE}, advances=0,progress=0,leverAngle=0,filmStart=0,frameId=0
  let autoWind=0,returning=0,returnAngle=0,shot=0,shotExposure=1/125,aperture=2,exposure=1/125,currentStop=2,lastTick=0
  const setState=(phase:Phase)=>{state={phase,frame:state.frame,partial:progress};report(state)}
  function transport(value:number) {
    progress=clamp(value,0,1)
    const travel=advances+progress
    for(const g of model.gears)g.group.rotation.z=travel*2*Math.PI*18/g.teeth*g.sign
    model.takeup.rotation.y=-travel*Math.PI*1.58;model.supplySpindle.rotation.y=travel*1.42
    model.filmTex.offset.x=-travel*.162
    const tick=Math.floor(travel*17)
    if(tick!==lastTick){audio.tick();lastTick=tick}
  }
  function finishWind(){
    transport(1);returning=performance.now();returnAngle=leverAngle;autoWind=0
    audio.complete();setState('ready')
  }
  function wind(){
    if(state.phase!=='idle')return
    audio.wake();filmStart=progress;autoWind=performance.now();returning=0;setState('advancing')
  }
  function fire(){
    if(state.phase!=='ready')return
    audio.wake();shot=performance.now();currentStop=aperture;shotExposure=exposure
    audio.shutter(exposure);setState('exposing')
  }
  function reload(){
    if(state.phase!=='empty')return
    advances=0;progress=0;state.frame=1;transport(0);setState('idle')
  }
  let drag:{id:number;x:number;y:number;base:number;distance:number}|null=null
  let pressed:number|null=null
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  function hit(e:PointerEvent){
    const r=canvas.getBoundingClientRect()
    pointer.set((e.clientX-r.left)/w*2-1,-(e.clientY-r.top)/h*2+1)
    ray.setFromCamera(pointer,cam)
    const hits=ray.intersectObjects([model.lever,model.shutter],true)
    if(!hits.length)return ''
    if(cam.position.y<.7)return ''
    let obj:T.Object3D|null=hits[0].object
    while(obj){if(obj===model.shutter)return 'shutter';if(obj===model.lever)return 'lever';obj=obj.parent}
    return ''
  }
  const down=(e:PointerEvent)=>{
    if(e.button!==0)return
    const type=hit(e)
    if(type==='lever'&&state.phase==='idle'){
      e.stopImmediatePropagation();audio.wake();controls.enabled=false;flight=null;returning=0
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:progress,distance:0};canvas.setPointerCapture(e.pointerId);setState('advancing')
    }else if(type==='shutter'){
      e.stopImmediatePropagation();pressed=e.pointerId;canvas.setPointerCapture(e.pointerId);fire()
    }
  }
  const move=(e:PointerEvent)=>{
    if(drag&&drag.id===e.pointerId){
      const distance=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)
      drag.distance=Math.max(drag.distance,distance)
      transport(drag.base+drag.distance/Math.max(62,w*.14));leverAngle=(progress-drag.base)*1.77
      if(progress>=1){finishWind();drag=null;controls.enabled=true}
    }else if(!e.buttons){canvas.style.cursor=hit(e)?'pointer':'grab'}
  }
  const up=(e:PointerEvent)=>{
    if(pressed===e.pointerId){pressed=null;e.stopImmediatePropagation()}
    if(!drag||drag.id!==e.pointerId)return
    e.stopImmediatePropagation();controls.enabled=true
    const tap=drag.distance<4&&e.type!=='pointercancel'
    drag=null
    if(tap){filmStart=progress;autoWind=performance.now()}
    else{returning=performance.now();returnAngle=leverAngle;setState('idle')}
  }
  canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move,true)
  canvas.addEventListener('pointerup',up,true);canvas.addEventListener('pointercancel',up,true)
  const phaseCurtains=(a:number,b:number)=>{
    model.curtainA.scale.x=Math.max(.0001,a);model.curtainA.position.x=-1.54*(1-a)
    model.curtainB.scale.x=Math.max(.0001,b);model.curtainB.position.x=1.54*(1-b)
  }
  const anchorPoints=[new T.Vector3(-2.70,1.72,.05),new T.Vector3(-.52,-.91,2.06)]
  let lastMarker='',lastRender=''
  const lastCameraMatrix=new T.Matrix4()
  let lastW=-1,lastH=-1
  function render(now:number){
    frameId=requestAnimationFrame(render)
    if(autoWind){const t=clamp((now-autoWind)/760,0,1);transport(filmStart+(1-filmStart)*ease(t));leverAngle=ease(t)*1.77;if(t===1)finishWind()}
    if(returning){const t=clamp((now-returning)/270,0,1);leverAngle=returnAngle*(1-ease(t));if(t===1)returning=0}
    model.lever.rotation.y=leverAngle
    let diaphragm=0
    if(shot){
      const s=(now-shot)/1000,hold=.085+shotExposure
      diaphragm=Math.min(clamp(s/.055,0,1),1-clamp((s-hold-.08)/.23,0,1))
      const open=ease(clamp((s-.044)/.065,0,1)),close=ease(clamp((s-hold)/.065,0,1))
      phaseCurtains(1-open,close)
      const flash=clamp(Math.sin(Math.PI*clamp((s-.04)/.20,0,1)),0,1)
      model.finderFlash.material.opacity=flash*.95
      model.shutter.position.y=1.78-diaphragm*.075
      if(s>hold+.34){
        shot=0;advances++;progress=0
        if(state.frame===36)setState('empty')
        else{state.frame++;setState('idle')}
      }
    }else phaseCurtains(progress,1-progress)
    model.setIris(.43-diaphragm*(.065+.32*(1-2/currentStop)))
    if(flight){
      const t=clamp((now-flight.time)/650,0,1),v=ease(t)
      // Spherical travel keeps the camera outside the body during a front-to-back inspection.
      const a=flight.start.clone().sub(flight.look),b=flight.end.clone().sub(flight.target)
      const sa=new T.Spherical().setFromVector3(a),sb=new T.Spherical().setFromVector3(b)
      let d=sb.theta-sa.theta;d=Math.atan2(Math.sin(d),Math.cos(d))
      const look=flight.look.clone().lerp(flight.target,v)
      cam.position.setFromSpherical(new T.Spherical(T.MathUtils.lerp(sa.radius,sb.radius,v),T.MathUtils.lerp(sa.phi,sb.phi,v),sa.theta+d*v)).add(look)
      controls.target.copy(look);if(t===1)flight=null
    }
    controls.update()
    const front=cam.position.z>4&&cam.position.y>-.5
    const points=anchorPoints.map((p,i)=>{
      const v=p.clone().project(cam);const x=(v.x+1)*w/2,y=(1-v.y)*h/2
      return {x,y,visible:front&&x>40&&x<w-65&&y>50&&y<h-45&&(i!==0||cam.position.x<8)}
    })
    const key=points.map(p=>[p.x.toFixed(1),p.y.toFixed(1),p.visible].join()).join()
    if(key!==lastMarker){markers(points);lastMarker=key}
    const pose=[leverAngle,progress,advances,diaphragm,shot?now:0].join('/')
    if(pose!==lastRender||lastW!==w||lastH!==h||!lastCameraMatrix.equals(cam.matrixWorld)){
      renderer.render(scene,cam)
      lastCameraMatrix.copy(cam.matrixWorld);lastRender=pose;lastW=w;lastH=h
    }
  }
  frameId=requestAnimationFrame(render)
  return {wind,fire,reset,focus,reload,setAperture:(v:number)=>{aperture=v},setSpeed:(v:number)=>{exposure=1/v},dispose:()=>{
    cancelAnimationFrame(frameId);observer.disconnect();controls.dispose()
    canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move,true);canvas.removeEventListener('pointerup',up,true);canvas.removeEventListener('pointercancel',up,true)
    const mats=new Set<T.Material>(),geos=new Set<T.BufferGeometry>(),textures=new Set<T.Texture>()
    scene.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)}})
    mats.forEach(m=>{Object.values(m).forEach(v=>{if(v instanceof T.Texture)textures.add(v)});m.dispose()})
    geos.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());env.dispose();renderer.dispose();canvas.remove()
  }}
}
export type Instrument=ReturnType<typeof createInstrument>
