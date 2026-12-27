import './style.css'
import {makeScene,sat, type State,type Pose} from './scene'
import {Soundscape} from './audio'

const element=(id:string)=>document.getElementById(id)!
const canvas=element('space') as HTMLCanvasElement
const hud=element('interface'),cards=element('labels'),jump=element('warp')
const nav=Array.from(document.querySelectorAll<HTMLButtonElement>('nav button'))
const ui=(id:string,listener:()=>void)=>element(id).addEventListener('click',listener)
const scene=makeScene(canvas), audio=new Soundscape()
const state:State={t:0,detail:0,explode:0,blue:0,night:0,zoom:1,yaw:0,pitch:0,surge:0,flight:0}
const views=['hero','detail','explode'] as const
const moods=['gold','blue','night'] as const
const effects=['卡冈图雅金环','蓝移引力弹弓','圆柱内壁星夜']
const captions=[
  ['GARGANTUA <b>×</b> COOPER STATION','卡冈图雅<span>与</span>库珀空间站'],
  ['COOPER STATION <b>·</b> INNER VALLEY','圆柱内壁<span>的</span>翻转大地'],
  ['COOPER STATION <b>·</b> ASSEMBLY','空间站轴向拆解']
]
const labels=[
  ['反射镜翼','Mirror shutters'],
  ['钛合金防护外壳','Armored hull'],
  ['隔热金箔层','Thermal baffles'],
  ['轨道穿梭机','Ranger shuttle'],
  ['倒置生态地表','Landscape shell'],
  ['反向旋转环','Counter-rotor'],
  ['零重力对接枢纽','Axial docking hub'],
  ['轴心太阳光管','Solar light spine'],
]
const leaders=element('leaders')
const badges=labels.map(([name,en],i)=>{
  const card=document.createElement('div')
  card.className='card'
  card.innerHTML='<b>0'+(i+1)+'</b><span>'+name+'<small>'+en+'</small></span>'
  cards.appendChild(card)
  const group=document.createElementNS('http://www.w3.org/2000/svg','g')
  group.innerHTML='<path/><circle r="5"/><circle r="2"/>'
  leaders.appendChild(group)
  return {card,group}
})

let view=0,mood=0,paused=false,dirty=true,slingshot=Infinity
let previous=performance.now(),hidden=false
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(x,hi))
const smooth=(x:number)=>sat(x)**2*(3-2*sat(x))
const values=()=>({detail:+(view===1),explode:+(view===2),blue:+(mood===1),night:+(mood===2)})
const cameraDefault=()=>({pitch:0,yaw:0,zoom:1})
const motion=()=>({...values(),...cameraDefault()})
type Axis=keyof ReturnType<typeof motion>
let transition:{start:ReturnType<typeof motion>,end:ReturnType<typeof motion>,elapsed:number,duration:number}|null=null
function updateHud(){
  hud.dataset.view=views[view]
  hud.classList.toggle('clean',hidden)
  hud.style.setProperty('--accent',['#f2bc73','#82caff','#ffb672'][mood])
  nav.forEach((b,i)=>{
    if(i!==2&&i!==4)b.setAttribute('aria-pressed',String(i===[0,1,3][view]))
  })
  element('moodText').textContent=effects[mood]
  document.querySelectorAll('#mood i').forEach((p,i)=>p.classList.toggle('on',mood===i))
  element('caption-en').innerHTML=captions[view][0]
  element('title').innerHTML=captions[view][1]
  element('sound').setAttribute('aria-pressed',String(audio.enabled))
  element('soundText').textContent=audio.enabled?'声音开':'声音关'
  element('play').classList.toggle('paused',paused)
  element('play').setAttribute('aria-label',paused?'播放模拟':'暂停模拟')
  dirty=true
}
function annotate(){
  cards.hidden=state.explode<.87
  if(cards.hidden)return
  cards.style.opacity=String(sat((state.explode-.87)/.13))
  const w=innerWidth,h=innerHeight
  const compact=w<650
  const pad=compact?11:w*.037
  const width=badges[0].card.offsetWidth
  const targets=scene.cards()
  badges.forEach(({card,group},i)=>{
    const left=i<4
    const y=h*(compact?[.18,.265,.73,.815]:[.219,.405,.592,.774])[i%4]
    const x=left?pad+width:w-pad-width
    card.style.left=(left?pad:x)+'px'
    card.style.top=y+'px'
    const px=w*targets[i].x,py=h*targets[i].y
    const mid=x+(left?1:-1)*Math.min(w*.087,Math.abs(px-x)*.45)
    const children=group.children
    group.style.opacity=px<2||px>w-2||py<0||py>h?'0':'1'
    children[0].setAttribute('d','M'+x+' '+y+' H'+mid+' L'+px+' '+py)
    for(let c=1;c<3;c++)children[c].setAttribute('transform','translate('+px+' '+py+')')
  })
}
function paint(){
  scene.render(state)
  annotate()
  jump.hidden=state.surge<.012
  element('jump').classList.toggle('active',!jump.hidden)
  jump.style.opacity=String(sat(state.surge*4))
  dirty=false
}
function startTransition(reset:boolean){
  const end=motion()
  if(!reset)Object.assign(end,{pitch:state.pitch,yaw:state.yaw,zoom:state.zoom})
  transition={start:{...state},end,elapsed:0,duration:reset?1.42:.93}
  updateHud()
}
function selectView(id:number){
  view=id;state.pose=undefined
  startTransition(true)
}
function advance(dt:number){
  if(transition){
    transition.elapsed+=dt
    const u=smooth(transition.elapsed/transition.duration)
    for(const key of Object.keys(transition.end) as Axis[]){
      state[key]=transition.start[key]*(1-u)+transition.end[key]*u
    }
    if(u>=1)transition=null
    dirty=true
  }
  if(!paused){
    step(dt)
    dirty=true
  }
  if(dirty)paint()
}
function step(dt:number){
  state.t+=dt
  slingshot+=dt
  state.surge=smooth(slingshot/1.05)*(1-smooth((slingshot-1.12)/3.33))
  state.flight=smooth(slingshot/2.63)*(1-smooth((slingshot-2.71)/2.34))
}
function animate(now:number){
  const dt=clamp((now-previous)/1000,0,.092)
  previous=now
  advance(dt)
  requestAnimationFrame(animate)
}
function leap(){
  if(slingshot<1.14)return
  paused=false
  slingshot=0
  audio.leap()
  updateHud()
}
function sound(){
  audio.set(!audio.enabled)
  updateHud()
}
function play(){paused=!paused;updateHud()}
function fullscreen(){
  if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{})
  else if(document.fullscreenEnabled)void document.documentElement.requestFullscreen().catch(()=>{})
}
function shortcut(key:string){
  switch(key){
    case '1':selectView(0);break
    case '2':selectView(1);break
    case '3':mood=(mood+1)%3;startTransition(false);break
    case '4':selectView(2);break
    case ' ':leap();break
    case 'm':sound();break
    case 'p':play();break
    case 'f':fullscreen();break
    case 'h':hidden=!hidden;updateHud();break
    case 'r':selectView(view);break
    default:return false
  }
  return true
}
nav.forEach(b=>b.addEventListener('click',()=>shortcut(b.dataset.key!)))
ui('sound',sound);ui('play',play);ui('full',fullscreen)
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(shortcut(e.key.toLowerCase()))e.preventDefault()
})
window.addEventListener('resize',()=>{scene.resize();dirty=true})
document.addEventListener('visibilitychange',()=>previous=performance.now())
const pointers=new Map<number,number[]>()
const separation=()=>{
  const [[x,y],[a,b]]=Array.from(pointers.values())
  return Math.hypot(x-a,y-b)
}
function free(){
  state.pose=undefined
  if(transition){Object.assign(state,values());transition=null}
  dirty=true
}
function scale(factor:number){free();state.zoom=clamp(state.zoom*factor,.29,2)}
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,[e.clientX,e.clientY])
})
canvas.addEventListener('pointermove',e=>{
  const last=pointers.get(e.pointerId)
  if(!last)return
  const distance=pointers.size===2?separation():0
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(distance>0){scale(distance/Math.max(1,separation()));return}
  free()
  state.yaw-=(e.clientX-last[0])*4.6/innerHeight
  state.pitch=clamp(state.pitch+(e.clientY-last[1])*3.65/innerHeight,-1.49,1.29)
})
canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId))
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  scale(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.033:.00125),-.32,.32)))
},{passive:false})
canvas.addEventListener('dblclick',()=>selectView(view))

// Deterministic inspection: state setters bypass easing, advances leave the clock parked.
function metrics(inspect=false){
  const boxes=cards.hidden?[]:badges.map(({card})=>card.getBoundingClientRect().toJSON())
  return {ready:true,view:views[view],mood:moods[mood],paused,time:state.t,transitioning:!!transition,
    surge:state.surge,zoom:state.zoom,yaw:state.yaw,pitch:state.pitch,hud:!hidden,calloutCount:boxes.length,callouts:boxes,
    audio:audio.metrics(),...scene.metrics(),geometry:inspect?scene.inspect():undefined}
}
function index(value:unknown,aliases:string[][],fallback:number){
  const i=aliases.findIndex(a=>a.includes(String(value).toLowerCase()))
  return i<0?fallback:i
}
function restore(s:Record<string,unknown>={}){
  transition=null
  const mode=s.view??s.mode??s.shot
  if(mode!==undefined){
    view=index(mode,[['hero','overview','1','0'],['detail','interior','2'],['explode','exploded','4']],view)
    Object.assign(state,cameraDefault())
    state.pose=undefined
  }
  mood=index(s.mood??s.lighting,[['gold','golden','default','0'],['blue','blueshift','1'],['night','twilight','2']],mood)
  Object.assign(state,values())
  const t=s.time??s.t
  if(typeof t==='number')state.t=t
  for(const k of ['zoom','pitch','yaw'] as const)if(typeof s[k]==='number')state[k]=s[k]
  if(typeof s.hud==='boolean')hidden=!s.hud
  if(s.audio!==undefined)audio.set(!!s.audio)
  paused=typeof s.paused==='boolean'?s.paused:true
  slingshot=typeof s.jumpTime==='number'?s.jumpTime:s.slingshot?1.08:Infinity
  step(0)
  previous=performance.now()
  updateHud();paint()
  return metrics()
}
function advanceSimulation(dt=1/60){
  paused=true
  if(transition){Object.assign(state,transition.end);transition=null}
  step(Math.max(0,dt))
  updateHud();paint()
  return metrics()
}
function setCameraPose(pose:Pose|number[]|null,target=[0,0,0],fov?:number){
  transition=null
  if(!pose)state.pose=undefined
  else if(Array.isArray(pose))state.pose={position:pose,target,fov}
  else if(pose.position)state.pose={...pose,target:pose.target??target}
  paint()
  return metrics()
}
Object.assign(window,{
  __setDioramaState:restore,__getDioramaMetrics:metrics,
  __setCameraPose:setCameraPose,__advanceSimulation:advanceSimulation,
})
updateHud()
paint()
previous=performance.now()
requestAnimationFrame(animate)
