import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeSky } from './sky'
import { makeHull } from './hull'
import { makeDeck } from './deck'
import { makeEngines } from './engines'
import { Soundscape } from './audio'
import type { Mood,V } from './surface'
import './style.css'

type Preset=1|2|3|4
const views={hero:1,catapult:2,cutaway:3,ventral:4} as const
interface Options {
  preset?:Preset|keyof typeof views
  mood?:Mood
  explode?:number
  launch?:boolean
  launchTime?:number
  paused?:boolean
  time?:number
  hud?:boolean
}
declare global{
  interface Window{
    __setSceneState:(o:Options)=>void
    __advanceSimulation:(dt:number)=>void
    __setCameraPose:(p:V,t:V)=>void
    __getSceneMetrics:()=>ReturnType<typeof metrics>
  }
}
const $=<E extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<E>(selector)!
const hud=$('#hud'),range=$<HTMLInputElement>('#explode'),trigger=$('#launch')
const sound=new Soundscape()
const viewButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-view]')]
const moodButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-mood]')]
const colors:Mood[]=['terminator','aurora','combat']
const state={preset:1 as Preset,mood:'terminator' as Mood,explode:0,launchTime:-1,paused:false,time:0,hud:true}
const clamp=T.MathUtils.clamp
const scene=new T.Scene()
const renderer=new T.WebGLRenderer({canvas:$('#film'),antialias:false,powerPreference:'high-performance',alpha:false})
renderer.info.autoReset=false
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1
renderer.outputColorSpace=T.SRGBColorSpace
const camera=new T.PerspectiveCamera(30,innerWidth/innerHeight,.35,4900)
const nav=new OrbitControls(camera,renderer.domElement)
nav.enableDamping=false;nav.minDistance=12;nav.maxDistance=2250;nav.zoomSpeed=.75
nav.rotateSpeed=.53;nav.panSpeed=.5;nav.screenSpacePanning=true
const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4})
const composer=new EffectComposer(renderer,target)
const basePass=new RenderPass(scene,camera)
const bloom=new UnrealBloomPass(new T.Vector2(1,1),.24,.36,1.03)
composer.addPass(basePass);composer.addPass(bloom);composer.addPass(new OutputPass())

// A linear HDR skydome for reflections. Both the shadowed hull and polished
// nacelles pick up the horizontal bands of sunlight and cool earthshine.
function lightProbe(){
  const w=512,h=256,data=new Uint16Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=(x/w-.5)*2*Math.PI,b=(y/h-.5)*Math.PI
    const v=Math.sin(b),hot=Math.exp(-Math.abs(v-.04)*9),glint=Math.exp(-Math.abs(a+2.15)*3)*hot
    const up=clamp(v*2.7,0,1)
    const c=[.45-.22*up+hot*.72+glint*7,.56-.17*up+hot*.94+glint*3.4,.76-.03*up+hot*1.1+glint*.92,1]
    for(let i=0;i<4;i++)data[(y*w+x)*4+i]=T.DataUtils.toHalfFloat(c[i])
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true
  return tex
}
scene.environment=lightProbe()
const sunlight=new T.DirectionalLight(0xffd29a,3.5)
sunlight.position.set(-608,185,-226)
sunlight.castShadow=true
Object.assign(sunlight.shadow.camera,{left:-393,right:393,top:255,bottom:-255,near:5,far:1290})
sunlight.shadow.camera.updateProjectionMatrix()
sunlight.shadow.mapSize.set(4096,4096)
sunlight.shadow.bias=-.00019;sunlight.shadow.normalBias=.24;sunlight.shadow.radius=1.45
const fill=new T.HemisphereLight(0xbddcff,0x97b9d8,1.3)
const key=new T.DirectionalLight(0xdbeaff,1.36);key.position.set(160,380,280)
const rim=new T.DirectionalLight(0xffc986,.84);rim.position.set(-110,-125,170)
scene.add(sunlight,fill,key,rim)
const updateSky=makeSky(scene)
const vessel=new T.Group();scene.add(vessel)
const updateHull=makeHull(vessel,renderer.capabilities.getMaxAnisotropy())
const updateEngines=makeEngines(vessel),updateDeck=makeDeck(vessel)
function setLight(m:Mood){
  const i=colors.indexOf(m)
  scene.environmentIntensity=[.62,.42,.32][i]
  sunlight.color.setHex([0xffc786,0x83ffcd,0xff8046][i])
  sunlight.intensity=[4.2,2.67,3.35][i]
  fill.color.setHex([0xbfd9ff,0xb6c7fc,0x819eff][i]);fill.intensity=[1.1,.81,.67][i]
  key.color.setHex([0xdaecff,0xaea0ff,0x7bb1ff][i]);key.intensity=[1.49,.9,.94][i]
  rim.color.setHex([0xffdfba,0x60baff,0xff6d30][i]);rim.intensity=[.92,.88,1.42][i]
  bloom.strength=[.115,.143,.154][i]
}
function layout(){
  const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(3700000/(innerWidth*innerHeight)))
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false)
  composer.setPixelRatio(ratio);composer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
const presets:Record<Preset,[V,V,number]>={
  1:[[396,313,658],[70,13,-35],27.4],
  2:[[3,19.6,106],[0,17,31],47],
  3:[[428,228,784],[55,8,-24],30.9],
  4:[[-475,-293,-677],[-4,6,-5],28.1]
}
let transition:null|{origin:T.Vector3,focus:T.Vector3,fov:number,elapsed:number,duration:number}=null
let explodeTarget=0,manualCamera=false
// Time-coded chase-camera stations. The first dolly clears the port launch
// lane, then arcs around the prow before picking up the second aircraft.
const stations:[number,V,V][]=[
  [0,[3,19.6,106],[0,17,31]],
  [.47,[3,19.6,106],[0,17,31]],
  [.98,[4,22,123],[0,15,53]],
  [1.45,[13,31,172],[-5,16,102]],
  [1.98,[32,54,248],[-12,34,182]],
  [2.32,[39,61,283],[-23,39,196]],
  [2.94,[-2,48,252],[3,19,98]],
  [3.31,[-26,36,208],[7,17,129]],
  [3.78,[-34,55,239],[13,31,172]],
  [4.21,[-41,71,291],[28,43,205]],
  [5.06,[-29,48,250],[8,25,95]],
  [6.56,[3,19.6,106],[0,17,31]],
  [6.85,[3,19.6,106],[0,17,31]]
]
const chasePath=(k:1|2)=>new T.CatmullRomCurve3(stations.map(row=>new T.Vector3(...row[k])),false,'catmullrom',.36)
const eyePath=chasePath(1),focusPath=chasePath(2)
function pose(id:Preset){
  const [p,t,lens]=presets[id]
  const factor=Math.max(1,(id===2?1.15:1.76)/camera.aspect)
  const point=new T.Vector3(...p),focus=new T.Vector3(...t)
  if(id===2&&state.launchTime>0&&state.launchTime<6.85){
    const i=Math.max(0,stations.findIndex(k=>k[0]>=state.launchTime)-1)
    const k=(i+(state.launchTime-stations[i][0])/(stations[i+1][0]-stations[i][0]))/(stations.length-1)
    eyePath.getPoint(k,point);focusPath.getPoint(k,focus)
  }
  if(id===2){
    const lift=state.explode*32
    point.y+=lift;focus.y+=lift
  }
  point.sub(focus).multiplyScalar(factor).add(focus)
  return {point,focus,lens}
}
function setCamera(id:Preset,immediate=false){
  manualCamera=false;state.preset=id
  explodeTarget=id===3?1:0
  if(immediate){
    transition=null;state.explode=explodeTarget
    const {point,focus,lens}=pose(id)
    camera.position.copy(point);nav.target.copy(focus);camera.fov=lens
    camera.updateProjectionMatrix();nav.update()
  }else{
    transition={origin:camera.position.clone(),focus:nav.target.clone(),fov:camera.fov,elapsed:0,duration:id===4||camera.position.y<0?1.9:1.44}
  }
}
function animateCamera(dt:number){
  if(!transition)return
  const a=transition
  a.elapsed+=dt
  const {point,focus,lens}=pose(state.preset)
  const u=clamp(a.elapsed/a.duration,0,1),k=u*u*u*(u*(u*6-15)+10)
  const p1=new T.Spherical().setFromVector3(a.origin.clone().sub(a.focus)),p2=new T.Spherical().setFromVector3(point.sub(focus))
  const angle=Math.atan2(Math.sin(p2.theta-p1.theta),Math.cos(p2.theta-p1.theta))
  nav.target.lerpVectors(a.focus,focus,k)
  camera.position.setFromSphericalCoords(T.MathUtils.lerp(p1.radius,p2.radius,k),T.MathUtils.lerp(p1.phi,p2.phi,k),p1.theta+angle*k).add(nav.target)
  camera.fov=T.MathUtils.lerp(a.fov,lens,k);camera.updateProjectionMatrix()
  nav.update()
  if(u>=1)transition=null
}
const group=$('#annotations')
const leaders=document.querySelector<SVGSVGElement>('#leaders')!
const pinData:[string,V,number][]=[
  ['低可探测舰岛',[0,39,-74],82],
  ['矢量升力引擎',[-199,7,-41],84],
  ['双层玄女机库',[-12,-7,82],16],
  ['环形聚变堆芯',[0,0,80],-51],
  ['粒子加速炮阵列',[189,18,-1],120],
  ['钛合金上装甲',[259,8,-57],61],
  ['电磁弹射甲板',[17,7,63],32],
  ['六边形隔热瓦',[167,-8,-36],-84]
]
const pins=pinData.map(([title,position,dy],i)=>{
  const div=document.createElement('div');div.className='pin';div.innerHTML='<b>0'+(i+1)+'</b>'+title
  group.appendChild(div)
  const path=document.createElementNS(leaders.namespaceURI,'path'),dot=document.createElementNS(leaders.namespaceURI,'circle')
  dot.setAttribute('r','3.7');leaders.append(path,dot)
  return {div,path,dot,position,dy}
})
const stats={calloutCount:0,calloutOverlaps:0,calloutOutOfBounds:0}
const frames=[$('#brand'),$('#controls'),$('#dock')]
function placePins(){
  stats.calloutCount=stats.calloutOverlaps=stats.calloutOutOfBounds=0
  group.hidden=state.explode<.45||!state.hud||innerHeight<290||innerWidth<315
  if(group.hidden)return
  const rects=frames.map(el=>el.getBoundingClientRect())
  const y0=Math.max(rects[0].bottom,rects[1].bottom)+13
  const y1=rects[2].top-12
  const inset=clamp(innerWidth*.029,10,63)
  const rows=y1-y0<170?3:4
  if(y1-y0<rows*(pins[0].div.offsetHeight+4)){group.hidden=true;return}
  const touches=(a:DOMRect,b:DOMRect)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
  pins.forEach(({div,path,dot,position,dy},i)=>{
    const v=new T.Vector3(...position)
    v.y+=dy*state.explode
    if(i===2)v.z+=72*state.explode
    v.project(camera)
    const px=(v.x+1)*innerWidth*.5,py=(1-v.y)*innerHeight*.5
    const left=i<4,row=i%4
    const show=row<rows&&v.z<1&&px>=5&&px<innerWidth-5&&py>=5&&py<innerHeight-5
    div.hidden=!show;div.style.display=show?'':'none'
    dot.setAttribute('visibility',show?'visible':'hidden');path.setAttribute('visibility',show?'visible':'hidden')
    if(!show)return
    const y=y0+(.5+row)*(y1-y0)/rows,h=div.offsetHeight,w=div.offsetWidth
    const x=left?inset:innerWidth-inset-w
    div.style.left=x+'px';div.style.top=(y-h*.5)+'px'
    const anchor=left?x+w:x,elbow=anchor+(left?1:-1)*Math.min(Math.abs(y-py)*1.2+21,Math.abs(px-anchor)*.61)
    path.setAttribute('d','M'+anchor+' '+y+' H'+elbow+' L'+px+' '+py)
    dot.setAttribute('cx',''+px);dot.setAttribute('cy',''+py)
    const b=div.getBoundingClientRect()
    if(b.x<0||b.y<0||b.right>innerWidth||b.bottom>innerHeight)stats.calloutOutOfBounds++
    for(const r of rects)if(touches(b,r))stats.calloutOverlaps++
    rects.push(b);stats.calloutCount++
  })
}
function refresh(){
  hud.hidden=!state.hud
  hud.dataset.still=String(state.paused)
  for(const b of viewButtons)b.setAttribute('aria-pressed',String(Number(b.dataset.view)===state.preset))
  for(const b of moodButtons)b.setAttribute('aria-pressed',String(b.dataset.mood===state.mood))
  const value=String(Math.round(state.explode*100))
  if(range.value!==value)range.value=value
  range.style.setProperty('--progress',value+'%')
  const output=$('output')
  if(output.textContent!==value+'%')output.textContent=value+'%'
  trigger.dataset.active=String(state.launchTime>=0)
  trigger.style.setProperty('--time',Math.max(0,state.launchTime/6.85*100)+'%')
  $('#audio').setAttribute('aria-pressed',String(sound.enabled))
  placePins()
}
function render(){
  const {time:t,mood:m,explode:e,launchTime:l}=state
  if(state.preset===2&&!transition&&!manualCamera){
    const {point,focus}=pose(2)
    camera.position.copy(point);nav.target.copy(focus);nav.update()
  }
  setLight(m)
  updateSky(t,m,camera);updateDeck(t,e,l,m);updateEngines(t,e,l,m);updateHull(t,e,m)
  renderer.info.reset()
  composer.render(0)
  refresh()
}
function advance(dt:number){
  if(!Number.isFinite(dt))return
  state.time+=dt
  if(state.launchTime>=0){state.launchTime+=dt;if(state.launchTime>=6.85)state.launchTime=-1}
  animateCamera(dt)
  const d=explodeTarget-state.explode
  if(d!==0)state.explode+=Math.sign(d)*Math.min(Math.abs(d),dt*.76)
  render()
}
let fps=0,last=0,count=0,since=0
function metrics(){
  const {preset,mood,explode,hud,launchTime}=state
  return {fps,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,preset,mood,explode,launching:launchTime>=0,hud,...stats}
}
layout()
setCamera(1,true)
render()
window.__setSceneState=(o:Options={})=>{
  if(o.preset!==undefined)setCamera(typeof o.preset==='number'?o.preset:views[o.preset],true)
  if(o.explode!==undefined)state.explode=explodeTarget=clamp(o.explode,0,1)
  if(o.mood!==undefined)state.mood=o.mood
  if(o.hud!==undefined)state.hud=o.hud
  if(o.paused!==undefined)state.paused=o.paused
  if(o.time!==undefined)state.time=o.time
  if(o.launch!==undefined)state.launchTime=o.launch?0:-1
  if(o.launchTime!==undefined&&o.launch!==false)state.launchTime=o.launchTime>=6.85?-1:o.launchTime
  last=performance.now();render()
}
window.__advanceSimulation=advance
window.__getSceneMetrics=metrics
window.__setCameraPose=(p,t)=>{
  transition=null;manualCamera=true;camera.position.set(...p);nav.target.set(...t);camera.lookAt(nav.target);camera.updateMatrixWorld()
  render()
}
function selectCamera(v:Preset){setCamera(v,state.paused);if(state.paused)render()}
function selectMood(m:Mood){state.mood=m;render()}
function hideHUD(){state.hud=!state.hud;refresh()}
function toggleSound(){sound.toggle();refresh()}
function launch(){
  if(state.launchTime>=0)return
  state.launchTime=0;sound.launch();render()
}
moodButtons.forEach(b=>b.onclick=()=>selectMood(b.dataset.mood as Mood))
viewButtons.forEach(b=>b.onclick=()=>selectCamera(Number(b.dataset.view) as Preset))
range.oninput=()=>{state.explode=explodeTarget=Number(range.value)*.01;render()}
trigger.onclick=launch;$('#hide').onclick=hideHUD;$('#audio').onclick=toggleSound
addEventListener('keydown',ev=>{
  if(ev.repeat||ev.altKey||ev.ctrlKey||ev.metaKey)return
  const key=ev.key.toLowerCase()
  if(/^[1-4]$/.test(key))selectCamera(Number(key) as Preset)
  else if(key==='q')selectMood(colors[(colors.indexOf(state.mood)+1)%3])
  else if(key==='h')hideHUD()
  else if(key==='m')toggleSound()
  else if(ev.code==='Space'||key===' '){ev.preventDefault();launch()}
})
nav.addEventListener('start',()=>{transition=null;manualCamera=true})
nav.addEventListener('change',()=>{if(state.paused&&manualCamera)render()})
renderer.domElement.ondblclick=()=>{if(!state.hud)hideHUD();else selectCamera(state.preset)}
addEventListener('resize',()=>{layout();if(!manualCamera&&!transition){const v=pose(state.preset);camera.position.copy(v.point);nav.target.copy(v.focus);nav.update()}render()})
function tick(now:number){
  const delta=Math.max(0,Math.min(.1,(now-(last||now))*.001))
  last=now
  if(!state.paused){
    if(since===0)since=now
    advance(delta);count++
    if(now-since>=500){fps=Math.round(10000*count/(now-since))/10;count=0;since=now}
  }else since=count=0
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
