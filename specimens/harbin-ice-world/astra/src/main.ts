import './style.css'
import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {Glare,V,nightFog} from './ice'
import {makePalace} from './palace'
import {makeLand} from './land'
import {makeSlide} from './slide'
import {makeWheel} from './wheel'
import {makeSky} from './sky'
import {makeCrowd,makeRiver,makeSnow} from './river'
import {createSoundscape,createSound} from './audio'

const $=(id:string)=>document.getElementById(id)!
const canvas=$('world') as HTMLCanvasElement
const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false,antialias:false,preserveDrawingBuffer:false})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=.85
renderer.info.autoReset=false
const scene=new T.Scene()
scene.fog=new T.FogExp2(nightFog[0],.0025)
const camera=new T.PerspectiveCamera(50,16/9,.09,2900)
scene.add(camera)
const sky=makeSky(scene),river=makeRiver(scene)
const glare=new Glare(),palace=makePalace(scene,glare),crowd=makeCrowd(scene,glare)
scene.add(glare.make())
const wheel=makeWheel(scene),slide=makeSlide(scene,camera),land=makeLand(scene,slide.curve),snow=makeSnow(scene)
// Downsample a larger single-sample HDR target in the output pass. This
// avoids an ANGLE Metal black frame in certain aerial views with 4x MSAA.
const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:0}))
composer.addPass(new RenderPass(scene,camera))
const bloom=new UnrealBloomPass(new T.Vector2(720,405),.158,.16,1.15)
composer.addPass(bloom)
composer.addPass(new OutputPass())
const sound=createSound()

const views=['冰城全景','冰宫仰望','超级冰滑梯','雪原俯瞰']
const atmospheres=['极光蓝冰夜','圣诞红金夜','暴雪寒晨']
const actNames=['冰城初醒','极光雪舞','冰晶烟花盛典','瑞雪银光余韵']
const clamp=T.MathUtils.clamp
const wrap=T.MathUtils.euclideanModulo
let preset=1,mood=0,time=4.5,hero=.61,paused=false,hud=true
let yaw=0,pitch=0,zoom=1,fps=0,dirty=true
const viewButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'))
const moodButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'))
const progress=document.querySelector<HTMLElement>('.progress')!
function updateHUD(){
 $('hud').classList.toggle('off',!hud)
 viewButtons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i+1===preset)))
 moodButtons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===mood)))
}
function resize(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
 const resolution=Math.min(devicePixelRatio||1,2180/w,1380/h,2)
 const scale=Math.min(Math.max(1.5,resolution),2200/w,1440/h)
 renderer.setPixelRatio(resolution)
 renderer.setSize(w,h,false)
 composer.setSize(Math.round(w*scale),Math.round(h*scale))
 bloom.setSize(Math.round(w*resolution*.66),Math.round(h*resolution*.66))
 camera.aspect=w/h;dirty=true
}
function orbit(from:T.Vector3,target:T.Vector3,fov:number,minY:number,maxY:number){
 const delta=from.sub(target)
 const radius=Math.max(.5,delta.length())
 const angle=Math.atan2(delta.x,delta.z)+yaw
 const polar=Math.acos(T.MathUtils.clamp(delta.y/radius,-1,1))
 const phi=clamp(polar+pitch,.095,Math.PI-.065)
 if(![angle,phi,radius,zoom].every(Number.isFinite))return
 camera.position.setFromSphericalCoords(radius*zoom,phi,angle).add(target)
 camera.position.y=clamp(camera.position.y,minY,maxY)
 if(preset===2){
  camera.position.x=clamp(camera.position.x,-14,14)
  camera.position.z=clamp(camera.position.z,41,75)
 }
 if(preset===1 && camera.position.y<29){
  // Stay over the paths and the slide on deep rotations around the park.
  const side=1-T.MathUtils.smoothstep(camera.position.z,58,75)
  camera.position.y=Math.max(camera.position.y,24*side)
 }
 camera.lookAt(target)
 camera.fov=clamp(fov+Math.max(0,1.55-camera.aspect)*30,30,100)
 camera.updateProjectionMatrix()
}
function showAct(){return hero<.18?1:hero<.5?2:hero<.82?3:4}
function render(){
 scene.fog!.color.setHex(nightFog[mood])
 const drift=time-5
 if(preset===1)orbit(V(3.8*Math.sin(drift*.078),12+.58*Math.sin(drift*.14),91),V(0,15,0),50,5,55)
 if(preset===2)orbit(V(-11.5+1.3*Math.sin(drift*.18),1.94+.035*Math.sin(drift*2.5),52.6+2*Math.sin(drift*.13)),V(-4.9,15.1,1),56,1.74,18)
 if(preset===4){
  const a=drift*.039-.42
  orbit(V(214*Math.sin(a),163+16*Math.sin(.05*drift),-42+214*Math.cos(a)),V(0,23,-49),55,137,385)
 }
 slide.update(time,mood,hero,preset===3,yaw,pitch)
 sky(time,mood,hero);palace(time,mood,hero);crowd(time,mood)
 land(time,mood,hero);wheel(time,mood,hero);snow(time,mood,hero)
 sound.update(mood,hero,paused)
 renderer.info.reset()
 river(mood,renderer,camera)
 composer.render(0)
 if(hud)progress.style.transform='scaleX('+hero+')'
 dirty=false
}
function tick(dt:number){
 time=Math.max(0,time+dt)
 hero=dt===0?hero:wrap(hero+dt/32,1)
}
let last=performance.now(),frameCount=0,start=last
function animate(now:number){
 const dt=clamp((now-last)*.001,0,.25);last=now
 if(!paused){
  tick(dt);frameCount++
  if(now-start>590){fps=Math.round(frameCount*1000/(now-start));start=now;frameCount=0}
  render()
 }else if(dirty)render()
 requestAnimationFrame(animate)
}
function atmosphere(input:string|number){
 if(typeof input==='number')return Number.isFinite(input)?clamp(Math.round(input),0,2):mood
 if(/dawn|frozen|snow|flurry|晨|暴雪|^2$/i.test(input))return 2
 if(/christmas|warm|gold|圣诞|红金|^1$/i.test(input))return 1
 if(/aurora|night|crystal|blue|极光|蓝冰|^0$/i.test(input))return 0
 return mood
}
type State={preset?:number,mood?:number|string,time?:number,heroState?:number,paused?:boolean,hud?:boolean}
function setSceneState(opts:State={}){
 if(Number.isFinite(opts.preset)){preset=clamp(Math.round(opts.preset!),1,4);yaw=pitch=0;zoom=1}
 if(opts.mood!==undefined)mood=atmosphere(opts.mood)
 if(Number.isFinite(opts.time))time=clamp(opts.time!,0,1e7)
 if(Number.isFinite(opts.heroState))hero=clamp(opts.heroState!,0,1)
 if(typeof opts.paused==='boolean'){paused=opts.paused;frameCount=0;start=performance.now()}
 if(typeof opts.hud==='boolean')hud=opts.hud
 updateHUD();render();last=performance.now()
}
Object.assign(window,{
 __setSceneState:setSceneState,
 __advanceSimulation:(dt:number)=>{if(Number.isFinite(dt))tick(clamp(dt,-1e6,1e6));render();last=performance.now()},
 __getSceneMetrics:()=>({fps,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,
  preset,presetName:views[preset-1],mood,moodName:atmospheres[mood],time,paused,heroState:hero,
  showAct:showAct(),showActName:actNames[showAct()-1],slideProgress:wrap(time,24)/24}),
 __createSoundscape:createSoundscape
})
const toggleHUD=()=>setSceneState({hud:!hud})
const startShow=()=>setSceneState({heroState:0,paused:false})
const toggleSound=async()=>{$('sound').setAttribute('aria-pressed',String(await sound.toggle()))}
viewButtons.forEach((el,i)=>el.onclick=()=>setSceneState({preset:i+1}))
moodButtons.forEach((el,i)=>el.onclick=()=>setSceneState({mood:i}))
$('hide').onclick=$('restore').onclick=toggleHUD
$('sound').onclick=toggleSound
$('show').onclick=startShow
addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
 switch(e.code){
  case 'Digit1':case 'Digit2':case 'Digit3':case 'Digit4':setSceneState({preset:Number(e.code.slice(-1))});break
  case 'KeyH':toggleHUD();break
  case 'KeyT':setSceneState({mood:(mood+1)%3});break
  case 'KeyM':toggleSound();break
  case 'KeyP':setSceneState({paused:!paused});break
  case 'Space':e.preventDefault();startShow();break
 }
})
let drag:{x:number,y:number,id:number}|null=null
canvas.onpointerdown=e=>{
 if(!Number.isFinite(e.clientX+e.clientY))return
 drag={x:e.clientX,y:e.clientY,id:e.pointerId}
 if(e.isTrusted && e.buttons)canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId||!Number.isFinite(e.clientX+e.clientY))return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 drag.x=e.clientX;drag.y=e.clientY
 yaw=clamp(yaw-dx*.0045,preset===3?-.52:preset===2?-.52:-Math.PI*8,preset===3?.52:preset===2?.52:Math.PI*8)
 pitch=clamp(pitch-dy*.0035,preset===3?-.16:preset===4?-.51:-.47,preset===3?.31:.42)
 dirty=true
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null}
canvas.onwheel=e=>{
 if(preset!==3&&Number.isFinite(e.deltaY)){
  zoom=clamp(zoom*Math.exp(clamp(e.deltaY,-200,200)*.0007),preset===2?.85:.75,1.52);dirty=true
 }
}
canvas.ondblclick=()=>setSceneState({preset})
addEventListener('resize',resize)
resize();updateHUD();render()
last=start=performance.now()
requestAnimationFrame(animate)
