import * as T from 'three'
import {createTower} from './tower'
import {createWorld} from './world'
import {createFilm} from './film'
import {createCabin,createLights} from './cabin'
import {createCity} from './city'
import {createRiverfront} from './riverfront'
import {createBoats} from './boats'
import {createSwarm} from './swarm'
import {createSound,createSoundscape} from './audio'
import './style.css'

const byId=(id:string)=>document.getElementById(id)!
const canvas=byId('view') as HTMLCanvasElement
const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false,antialias:false})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.1
renderer.info.autoReset=false
const V=T.Vector3,clamp=T.MathUtils.clamp,deg=T.MathUtils.degToRad
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.36,16000)
const world=createWorld(scene),film=createFilm(renderer),tower=createTower(scene)
const city=createCity(scene),banks=createRiverfront(scene),boats=createBoats(scene)
const swarm=createSwarm(scene),cabin=createCabin(scene),lights=createLights(scene)
const shots=['花城远眺','珠江仰望','摩天轮气泡舱','云端俯瞰']
const moods=['珠江霓虹夜','珠水晚霞','岭南烟雨']
const acts=['珠江星阵起飞','英雄木棉盛放','岭南醒狮','羊城光带']
const chapters=['壹','贰','叁','肆']
const qa=location.hash==='#qa'
let preset=1,mood=0,time=12,heroState=.30,paused=qa,hud=true
let orbit=0,lift=0,zoom=1,fps=0
const sound=createSound(()=>heroState)
const cameraButtons=Array.from(document.querySelectorAll<HTMLElement>('[data-shot]'))
const moodButtons=Array.from(document.querySelectorAll<HTMLElement>('[data-mood]'))
const act=()=>heroState<.16?0:heroState<.44?1:heroState<.78?2:3
let lastAct=-1
function syncHud(){
 byId('hud').hidden=!hud
 byId('hud').classList.toggle('onboard',preset===3)
 byId('restore').hidden=hud
 byId('mood').textContent=moods[mood]
 cameraButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(preset===i+1)))
 moodButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(mood===i)))
}
function updateAct(){
 if(!hud)return
 const active=act()
 if(lastAct!==active){
  byId('actNum').textContent='第'+chapters[active]+'幕'
  byId('act').textContent=acts[active]
  lastAct=active
 }
 byId('elapsed').setAttribute('stroke-dasharray',heroState.toFixed(5)+' 1')
}
const finite=(x:unknown,fallback:number)=>typeof x==='number'&&Number.isFinite(x)?x:fallback
const focus=new V(),position=new V(),show=new V(),diff=new V(),axis=new V(0,1,0),approach=new V()
function compose(){
 const t=time-12
 let fov=36,scale=1
 const cabinView=preset===3
 camera.near=cabinView?.06:.54
 if(preset===1){
  position.set(-770,173,-1025)
  focus.set(98,221,-216)
  show.set(143,387,-378)
  scale=.972;fov=39
 }else if(preset===2){
  position.set(-521,10.6,-537)
  focus.set(97,214,-147)
  show.set(134,311,-291)
  scale=.82;fov=54
 }else if(cabinView){
  position.copy(tower.pod(time))
  focus.set(158*Math.sin(t*.03),268,-1160)
  show.set(2,509,-675)
  fov=58;scale=.683
 }else{
  // A long lensing pass towards the inclined wheel, then back over the city.
  const push=(.5-.5*Math.cos(t*.074))**2
  const sweep=.239*Math.sin(t*.043)
  focus.set(172,240,-255).lerp(approach.set(90,371,-209),push)
  position.set(-305,745+30*Math.sin(t*.052),585).lerp(approach.set(-98,662,249),push)
  position.applyAxisAngle(axis,sweep)
  focus.applyAxisAngle(axis,sweep)
  show.set(820-230*push,330+107*push,-135-138*push).applyAxisAngle(axis,sweep*.87)
  fov=56;scale=.99-.085*push
 }
 const widen=clamp(1.5/camera.aspect,1,preset===4?2.95:2.5)
 camera.fov=clamp(T.MathUtils.radToDeg(2*Math.atan(Math.tan(deg(fov)*.5)*widen))*zoom,18,109)
 if(preset===4&&camera.aspect<.91){
  const narrow=T.MathUtils.smoothstep(.91-camera.aspect,0,.52)
  show.x-=narrow*179;show.y+=narrow*216;show.z-=narrow*72
 }
 camera.updateProjectionMatrix()
 diff.subVectors(position,focus)
 const radius=clamp(finite(diff.length(),1000),1,10000)
 const yaw=finite(Math.atan2(diff.x,diff.z)+orbit,0)
 const phi=clamp(finite(Math.acos(T.MathUtils.clamp(finite(diff.y/radius,0),-1,1))+lift,1),.075,Math.PI-.075)
 diff.setFromSphericalCoords(radius,phi,yaw)
 if(cabinView){
  cabin.position.copy(position)
  cabin.scale.set(Math.min(1,camera.aspect*widen*1.01/1.65),widen,1)
  cabin.lookAt(position.clone().multiplyScalar(2).sub(focus))
  cabin.rotateZ(.012*Math.sin(.29*t))
  focus.copy(position).sub(diff)
 }else if(preset===2){
  focus.copy(position).sub(diff)
 }else{
  position.copy(focus).add(diff)
  const liftOverCity=T.MathUtils.smoothstep(Math.abs(orbit),.025,.56)
  position.y=Math.max(position.y,preset===4?498:18+584*liftOverCity)
  // Keep the choreography off the mast, even on a reverse orbit.
  if(preset===1)show.applyAxisAngle(axis,orbit*T.MathUtils.smoothstep(Math.abs(orbit),.34,.95))
  else show.applyAxisAngle(axis,orbit*T.MathUtils.smoothstep(Math.abs(orbit),.22,.73))
 }
 camera.position.copy(position);camera.lookAt(focus);camera.updateMatrixWorld()
 tower.roof.visible=!cabinView
 tower.heroPod.visible=!cabinView
 swarm.update(time,heroState,show,camera,scale)
 lights(time,heroState,show)
 world.spill(show,heroState)
}
function render(){
 renderer.info.reset()
 world.update(time,mood)
 tower.update(time,heroState,mood);city.update(time,heroState,mood)
 banks.update(time,heroState,mood);boats.update(time,heroState,mood)
 compose()
 cabin.visible=false;world.reflect(renderer,camera)
 cabin.visible=preset===3;film.render(scene,camera,time,mood)
 updateAct()
}
function resize(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
 camera.aspect=w/h
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 renderer.setSize(w,h,false)
 world.resize(canvas.width,canvas.height);film.resize(canvas.width,canvas.height)
 render()
}
type Options={preset?:1|2|3|4,mood?:number|string,time?:number,heroState?:number,paused?:boolean,hud?:boolean}
const parseMood=(m:number|string)=>{
 if(typeof m==='number')return clamp(Math.round(finite(m,0)),0,2)
 if(/rain|mist|烟雨|^2$/i.test(m))return 2
 if(/sunset|dusk|crimson|晚霞|^1$/i.test(m))return 1
 return 0
}
function setSceneState(o:Options={}){
 if(o.preset!==undefined){
  preset=clamp(Math.round(finite(o.preset,preset)),1,4)
  orbit=0;lift=0;zoom=1
 }
 if(o.paused!==undefined){
  paused=!!o.paused
  sound.pause(paused)
 }
 if(o.hud!==undefined)hud=!!o.hud
 time=clamp(finite(o.time,time),-1e6,1e6)
 heroState=clamp(finite(o.heroState,heroState),0,1)
 if(o.mood!==undefined){
  mood=parseMood(o.mood);sound.setMood(mood,heroState)
 }
 if(o.heroState!==undefined||o.paused===false)sound.sync(heroState)
 syncHud();render()
}
function advanceSimulation(dt:number){
 const step=clamp(finite(dt,0),-1e6,1e6)
 time+=step
 heroState+=step/72
 heroState-=Math.floor(heroState)
 render()
}
function metrics(){
 const {triangles,calls}=renderer.info.render
 return {fps,triangles,drawCalls:calls,preset,presetName:shots[preset-1],mood,moodName:moods[mood],time,paused,heroState,droneCount:1800,droneAct:acts[act()]}
}
function toggleSound(){
 const enabled=sound.toggle(mood,heroState)
 byId('sound').setAttribute('aria-pressed',String(enabled))
}
const hide=()=>setSceneState({hud:!hud}),start=()=>setSceneState({heroState:0,paused:false})
const cycle=()=>setSceneState({mood:(mood+1)%3})
byId('hide').onclick=byId('restore').onclick=hide
byId('sound').onclick=toggleSound;byId('start').onclick=start;byId('cycle').onclick=cycle
cameraButtons.forEach((b,i)=>b.onclick=()=>setSceneState({preset:i+1 as Options['preset']}))
moodButtons.forEach((b,i)=>b.onclick=()=>setSceneState({mood:i}))
addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
 const key=e.key.toLowerCase()
 if('1234'.includes(key)&&key.length===1)setSceneState({preset:+key as Options['preset']})
 else if(e.code==='Space'){e.preventDefault();start()}
 else if(key==='t')cycle()
 else if(key==='h')hide()
 else if(key==='m')toggleSound()
 else if(key==='p')setSceneState({paused:!paused})
})
let drag=-1,x=0,y=0,travel=0
canvas.onpointerdown=e=>{
 if(!e.isPrimary&&e.pointerType==='touch')return
 if(e.isTrusted)canvas.setPointerCapture(e.pointerId)
 drag=e.pointerId;travel=0
 x=e.clientX;y=e.clientY
}
canvas.onlostpointercapture=canvas.onpointercancel=()=>drag=-1
canvas.onpointerup=e=>{
 if(e.pointerId!==drag)return
 drag=-1
 if(!hud&&travel<5)hide()
}
canvas.onpointermove=e=>{
 if(e.pointerId!==drag)return
 const dx=finite(e.clientX-x,0),dy=finite(e.clientY-y,0)
 travel+=Math.hypot(dx,dy)
 const sensitivity=deg(camera.fov)/Math.max(1,innerHeight)
 const inside=preset===2||preset===3
 const limit=preset===3?.52:(preset===2?1.5:Math.PI)
 orbit=clamp(finite(orbit+dx*sensitivity*(inside?1:-1),0),-limit,limit)
 lift=clamp(finite(lift+dy*sensitivity*(inside?1:-1),0),preset===3?-.38:-.88,preset===3?.41:1.12)
 x=e.clientX;y=e.clientY
 if(paused)render()
}
canvas.onwheel=e=>{
 e.preventDefault()
 zoom=clamp(finite(zoom*Math.exp(clamp(e.deltaY,-400,400)*.00085),1),.44,1.42)
 if(paused)render()
}
canvas.ondblclick=()=>setSceneState({preset:preset as Options['preset']})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!paused)sound.sync(heroState)
})
addEventListener('resize',resize)
syncHud();resize()
Object.assign(window,{__setSceneState:setSceneState,__getSceneMetrics:metrics,__advanceSimulation:advanceSimulation,__createSoundscape:createSoundscape})
let last=performance.now(),mark=last,count=0
function animate(now:number){
 const dt=Math.max(0,Math.min((now-last)*.001,.25));last=now
 if(!paused){
  advanceSimulation(dt)
  count++
  if(now-mark>=600){fps=Math.round(count*1000/(now-mark));mark=now;count=0}
 }else{mark=now;count=0}
 requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
