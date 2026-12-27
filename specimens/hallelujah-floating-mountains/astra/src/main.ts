import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {V,clamp} from './terrain-math'
import {buildArchipelago} from './archipelago'
import {createAtmosphere,palette,type Mood} from './atmosphere'
import {createEcology} from './ecology'
import {Soundscape,measureAudio} from './audio'
import './pandora.css'
const $=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!
const root=$('#atlas'),canvas=$<HTMLCanvasElement>('#world')
const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.info.autoReset=false
const scene=new T.Scene(),cam=new T.PerspectiveCamera(44,1,.28,1500)
const air=createAtmosphere(scene,cam),land=buildArchipelago(scene),life=createEcology(scene,cam,land,air)
const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
composer.addPass(air.aerial);composer.addPass(life.pass)
const bloom=new UnrealBloomPass(new T.Vector2(640,360),.27,.45,.94)
composer.addPass(bloom);composer.addPass(new OutputPass())
const aa=new ShaderPass(FXAAShader);composer.addPass(aa)
const poses={
  hero:{eye:V(12,31,151),target:V(0,12,-24),fov:45,en:'ARCHIPELAGO PANORAMA'},
  arch:{eye:V(48,24,51),target:V(9,26,-20),fov:52,en:'THROUGH THE STONE ARCH'},
  abyss:{eye:V(9,-29,34),target:V(13,32,-20),fov:68,en:'ABOVE THE CLOUD SEA'},
  summit:{eye:V(-47,104,56),target:V(9,20,-22),fov:52,en:'OVER THE CANOPY'}
}
type View=keyof typeof poses
const viewIds=Object.keys(poses) as View[],moodIds=Object.keys(palette) as Mood[]
const names={morning:'晨雾云海飞瀑',night:'潘多拉荧光夜幕',sunset:'暮金风暴霞光'}
const target=V(),eye=V(),desEye=V(),desTar=V()
let view:View='hero',mood:Mood='morning',time=0,pulse=-100,lastShadow=-90,paused=false,custom=false
let phi=0,theta=0,zoom=1,px=0,py=0,grabbing=false,hidden=false,frameW=1,frameH=1,dtAvg=1/60
const audio=new Soundscape()
function resize(){
  const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio||1,1.4,Math.sqrt(2450000/(w*h)))
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);composer.setPixelRatio(ratio);composer.setSize(w,h)
  const size=renderer.getDrawingBufferSize(new T.Vector2());frameW=size.x;frameH=size.y
  aa.uniforms.resolution.value.set(1/frameW,1/frameH);air.resize(frameW,frameH);cam.aspect=w/h;cam.updateProjectionMatrix()
}
function ui(){
  document.querySelectorAll<HTMLElement>('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)))
  document.querySelectorAll<HTMLElement>('[data-mood]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mood===mood)))
  $('#viewEn').textContent=poses[view].en;$('#moodName').textContent=names[mood]
  $('#sound').setAttribute('aria-pressed',String(audio.enabled));root.classList.toggle('clean',hidden)
  $('#pulse').classList.toggle('active',time-pulse<5.5)
}
function changeView(v:View){view=v;custom=false;phi=theta=0;zoom=1;ui()}
function selectMood(m:Mood){mood=m;lastShadow=-90;ui()}
function tide(){pulse=time;ui()}
function tick(dt:number,immediate=false){
  time+=dt
  const b=immediate?1:1-Math.exp(-dt*2.4),p=poses[view]
  if(!custom){
    const motion=view==='hero'?1:view==='arch'?1.4:view==='summit'?2:0.58
    desTar.copy(p.target).add(V(Math.sin(time*.065)*.9*motion,Math.sin(time*.047)*.35,0))
    const delta=p.eye.clone().sub(p.target)
    const s=new T.Spherical().setFromVector3(delta)
    s.theta+=theta+.024*motion*Math.sin(time*.060);s.phi=clamp(s.phi+phi,.16,Math.PI-.19);s.radius*=zoom
    desEye.copy(desTar).add(V().setFromSpherical(s));eye.lerp(desEye,b);target.lerp(desTar,b)
    const fov=p.fov+(cam.aspect<1?12:0);if(Math.abs(cam.fov-fov)>.003){cam.fov+=(fov-cam.fov)*b;cam.updateProjectionMatrix()}
    cam.position.copy(eye);cam.lookAt(target)
  }
  cam.updateMatrixWorld()
  air.update(time,mood,immediate?1:1-Math.exp(-dt*1.9))
  land.update(time,air.uniforms.uDark.value,pulse);life.update(time,pulse,frameW,frameH)
  bloom.strength=.26+.16*air.uniforms.uDark.value
  if(time-lastShadow>1.1||immediate){renderer.shadowMap.needsUpdate=true;lastShadow=time}
  renderer.info.reset();air.render(renderer);composer.render(dt)
  const angle=Math.atan2(target.x-cam.position.x,cam.position.z-target.z),ab=['N','NE','E','SE','S','SW','W','NW'],i=(Math.round(angle*4/Math.PI)+8)%8
  $('#bearing').textContent=ab[i];$('#bearL').textContent=ab[(i+7)%8];$('#bearR').textContent=ab[(i+1)%8]
  if(time-pulse>=5.5)$('#pulse').classList.remove('active')
}
async function toggleSound(){await audio.toggle();ui()}
document.querySelectorAll<HTMLElement>('[data-view]').forEach(b=>b.onclick=()=>changeView(b.dataset.view as View))
document.querySelectorAll<HTMLElement>('[data-mood]').forEach(b=>b.onclick=()=>selectMood(b.dataset.mood as Mood))
$('#sound').onclick=()=>void toggleSound();$('#hide').onclick=$('#reveal').onclick=()=>{hidden=!hidden;ui()};$('#pulse').onclick=tide
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
  if(e.code==='Digit3'&&e.shiftKey){selectMood(moodIds[(moodIds.indexOf(mood)+1)%3]);e.preventDefault()}
  else if(/^Digit[1-4]$/.test(e.code))changeView(viewIds[Number(e.code.slice(-1))-1])
  else if(e.code==='Space'){e.preventDefault();tide()}
  else if(e.code==='KeyM')void toggleSound()
  else if(e.code==='KeyH'){hidden=!hidden;ui()}
  else if(e.code==='KeyC')selectMood(moodIds[(moodIds.indexOf(mood)+1)%3])
})
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);grabbing=true;px=e.clientX;py=e.clientY}
canvas.onpointermove=e=>{if(grabbing){custom=false;theta-=(e.clientX-px)*.0038;phi-=(e.clientY-py)*.0032;px=e.clientX;py=e.clientY}}
canvas.onpointerup=canvas.onpointercancel=()=>{grabbing=false}
canvas.addEventListener('wheel',e=>{e.preventDefault();custom=false;zoom=clamp(zoom*Math.exp(e.deltaY*.00085),.48,2.3)},{passive:false})
type State={view?:View|number,mood?:Mood|number,atmosphere?:Mood|number,paused?:boolean,time?:number,pulse?:boolean,hud?:boolean}
type CameraPose={position:[number,number,number],target:[number,number,number],fov?:number}
function setState(s:State){
  const v=typeof s.view==='number'?viewIds[s.view-1]:s.view
  const raw=s.mood??s.atmosphere,m=typeof raw==='number'?moodIds[raw-1]:raw
  if(v&&viewIds.includes(v))changeView(v);if(m&&moodIds.includes(m))selectMood(m)
  if(typeof s.paused==='boolean')paused=s.paused
  if(Number.isFinite(s.time)){time=Math.max(0,s.time!);lastShadow=-90}
  if(typeof s.hud==='boolean')hidden=!s.hud
  if(s.pulse)tide()
  ui();tick(0,true);return metrics()
}
function cameraPose(p:CameraPose){
  if(!p||!Array.isArray(p.position)||!Array.isArray(p.target)||![...p.position,...p.target].every(Number.isFinite))return false
  custom=true;cam.position.fromArray(p.position);eye.copy(cam.position);target.fromArray(p.target)
  if(p.fov)cam.fov=clamp(p.fov,18,95);cam.updateProjectionMatrix();cam.lookAt(target);tick(0,true);return true
}
const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
function metrics(){return {view,mood,time,paused,hud:!hidden,position:cam.position.toArray(),target:target.toArray(),fov:cam.fov,monoliths:land.groups.length,waterfalls:land.falls.length,trees:land.treeCount,vines:land.vineCount,flyers:life.flyers,spores:life.spores,pulseAge:time-pulse,audioEnabled:audio.enabled,gpu,shadow:'PCFShadowMap',bloomThreshold:bloom.threshold,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,smoothedFrameMs:dtAvg*1000,viewport:[frameW,frameH]}}
Object.assign(window,{__setDioramaState:setState,__advanceSimulation:(dt:number)=>{if(Number.isFinite(dt)&&dt>=0)tick(dt,true);return metrics()},__setCameraPose:cameraPose,__getDioramaMetrics:metrics,__measureDioramaAudio:measureAudio})
resize();ui();tick(0,true);root.dataset.ready='true';addEventListener('resize',()=>{resize();tick(0,true)})
let last=performance.now()
renderer.setAnimationLoop(now=>{const delta=Math.max(0,(now-last)*.001);last=now;if(!paused&&!document.hidden){dtAvg+=(Math.min(delta,.25)-dtAvg)*.06;tick(Math.min(delta,.12))}})
