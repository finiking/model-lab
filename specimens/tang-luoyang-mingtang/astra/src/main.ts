import './style.css'
import * as T from 'three'
import {createSound} from './audio'
import {createCity} from './city'
import {createRiver} from './river'
import {monuments} from './monuments'
import {firmament} from './air'
import {opticalFinish} from './finish'

const get=(id:string)=>document.getElementById(id)!
const canvas=get('view') as HTMLCanvasElement
const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false,alpha:false})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
renderer.info.autoReset=false
const scene=new T.Scene()
scene.fog=new T.FogExp2(0x584e77,.00185)
const camera=new T.PerspectiveCamera(36,1,.45,2400)
const effects=opticalFinish(renderer)
const hemi=new T.HemisphereLight(0xfff4dc,0xcb7d5b,1.48)
const key=new T.DirectionalLight(0xffeedc,1.88),fill=new T.DirectionalLight(0xff975e,1)
key.castShadow=true
Object.assign(key.shadow.camera,{left:-179,right:179,top:190,bottom:-190,near:8,far:900})
key.shadow.mapSize.set(3072,3072);key.shadow.normalBias=.115;key.shadow.bias=-.00013;key.shadow.radius=2
key.target.position.set(0,35,-36)
scene.add(hemi,key,key.target,fill)
const audio=createSound()
const sky=firmament(scene)
const palace=monuments(scene,renderer.capabilities.getMaxAnisotropy())
const city=createCity(scene)
const river=createRiver(scene)
const moods=['Shangyuan Lantern Night','Tang Golden Sunset','First Snow Dawn']
const presets=['Imperial Axis Panorama','Mingtang Eaves Macro','Canal Lantern Fleet','Sky-Lantern Summit']
const poses=[
  [174,88,280, 0,35,0, 41.5],
  [76.8,43,10, 14,51,5, 43],
  [87,11.5,213.5, 12,10.5,84, 53],
  [27,101,-41, -8,88,11, 49]
]
let mood=0,preset=1,paused=false,time=6,power=.28,dpr=1
let last=performance.now(),frames=0,previous=last,fps=0,dirty=true
let pose=poses[0].slice(),flight:{from:number[],to:number[],start:number}|null=null
let festival=-1, waveStart=0, lift=power, beforeLift=lift
const seasons=[...get('seasons').querySelectorAll('button')]
const shots=[...get('presets').querySelectorAll('button')]
const pressed=(el:HTMLElement,v:boolean)=>el.setAttribute('aria-pressed',String(v))
function setMood(n:number){
  mood=n
  get('season-name').textContent=moods[mood]
  seasons.forEach((e,i)=>pressed(e,mood===i))
  hemi.color.setHex([0x9ab4ff,0xffd9bf,0xd5e8ff][mood])
  hemi.groundColor.setHex([0xd69983,0xf9926c,0xe2dada][mood])
  hemi.intensity=[1.1,1.45,1.56][mood]
  key.color.setHex([0xb3ccff,0xffae63,0xffddae][mood])
  key.position.set(-237,[329,123,176][mood],[-163,-312,-210][mood])
  key.intensity=[1.68,3.6,2.31][mood]
  fill.color.setHex([0xffac68,0xe49072,0xffe3d1][mood])
  fill.position.set(200,123,231)
  fill.intensity=[.74,.5,.53][mood]
  scene.fog!.color.setHex([0x453e61,0xaf5e50,0xbcc6db][mood])
  ;(scene.fog as T.FogExp2).density=[.00174,.00159,.00212][mood]
  renderer.toneMappingExposure=[1.03,.96,.88][mood]
  renderer.shadowMap.needsUpdate=true
  audio.setMood(mood)
  dirty=true
}
function choose(n:number,tween=false){
  const from=pose.slice(),to=poses[n-1].slice()
  preset=n
  shots.forEach((e,i)=>pressed(e,preset===i+1))
  if(tween)flight={from,to,start:performance.now()}
  else {flight=null;pose=to}
  dirty=true
}
function pause(on:boolean){
  if(paused&&!on){previous=last=performance.now();frames=0}
  paused=on
  const btn=get('pause')
  pressed(btn,paused)
  btn.title=paused?'Play (Space)':'Pause (Space)'
  btn.setAttribute('aria-label',paused?'Play':'Pause')
  btn.querySelector('path')!.setAttribute('d',paused?'M7 4l12 8-12 8Z':'M8 5v14M16 5v14')
}
function resize(){
  dpr=Math.min(devicePixelRatio,1.55,2200/innerWidth)
  renderer.setPixelRatio(dpr);renderer.setSize(innerWidth,innerHeight,false)
  effects.resize(canvas.width,canvas.height)
  camera.aspect=innerWidth/innerHeight
  dirty=true
}
function render(){
  const [x,y,z,tx,ty,tz,fov]=pose
  camera.position.set(x,y,z)
  camera.lookAt(tx,ty,tz)
  camera.fov=Math.min(96,2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(fov*.5))*Math.max(1,1.15/camera.aspect))))
  camera.updateProjectionMatrix()
  sky(time,mood,power,lift)
  palace(mood,power,canvas.height*camera.projectionMatrix.elements[5]*.5)
  city.update(time,mood,power)
  river.update(time,mood,power)
  renderer.info.reset()
  effects.draw(scene,camera,mood)
  dirty=false
}
function advance(dt:number){
  time+=dt
  if(festival>=0){
    const u=T.MathUtils.clamp((time-festival)/12,0,1)
    lift=beforeLift+.88*u*u*(3-2*u)
    power=T.MathUtils.lerp(waveStart,.28,u)+(1-waveStart)*Math.sin(Math.PI*u)
    if(u>=1){festival=-1;pressed(get('release'),false)}
  }
  dirty=true
}
function loop(now:number) {
  const dt=Math.min(.1,Math.max(0,(now-last)*.001))
  last=now
  if(!paused)advance(dt)
  if(flight){
    const {from,to,start}=flight
    const u=T.MathUtils.clamp((now-start)/1850,0,1),v=u*u*(3-2*u)
    pose=from.map((el,i)=>T.MathUtils.lerp(el,to[i],v))
    if((from[2]<0)!==(to[2]<0))pose[1]+=95*Math.sin(Math.PI*v)
    if(u===1)flight=null
    dirty=true
  }
  if(dirty){
    render()
    if(!paused){
      frames++
      if(now-previous>700){fps=frames*1000/(now-previous);previous=now;frames=0}
    }
  }
  requestAnimationFrame(loop)
}
function adjust(yaw:number,pitch:number,zoom:number) {
  flight=null
  const target=new T.Vector3(...pose.slice(3,6))
  const off=new T.Vector3(...pose.slice(0,3)).sub(target)
  const s=new T.Spherical().setFromVector3(off)
  s.radius=T.MathUtils.clamp(s.radius*zoom,48,524)
  s.theta+=yaw;s.phi=T.MathUtils.clamp(s.phi+pitch,.18,Math.acos(T.MathUtils.clamp((5-target.y)/s.radius,-1,1)))
  off.setFromSpherical(s).add(target)
  pose.splice(0,3,...off.toArray())
  dirty=true
}
const pointers=new Map<number,T.Vector2>()
function pinch(){const [a,b]=pointers.values();return a?.distanceTo(b)||1}
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
})
canvas.addEventListener('pointermove',e=>{
  const v=pointers.get(e.pointerId)
  if(!v)return
  const span=pointers.size===2?pinch():1
  const dx=e.clientX-v.x,dy=e.clientY-v.y
  v.set(e.clientX,e.clientY)
  if(pointers.size===2)adjust(0,0,span/pinch())
  else adjust(-dx*.0033,-dy*.003,1)
})
canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId))
canvas.addEventListener('wheel',e=>{e.preventDefault();adjust(0,0,Math.exp(T.MathUtils.clamp(e.deltaY*.0011,-.25,.25)))},{passive:false})
canvas.addEventListener('dblclick',()=>choose(preset,true))
function release(){
  if(festival>=0)return
  beforeLift=lift
  waveStart=power
  festival=time
  pause(false)
  pressed(get('release'),true)
}
get('release').onclick=release
async function sound(){
  const result=audio.toggle()
  pressed(get('audio'),audio.stats().enabled)
  const on=await result;pressed(get('audio'),on)
  get('audio').querySelector('span')!.textContent=on?'Sound on':'Sound off'
}
function fullscreen(){
  if(document.fullscreenElement)void document.exitFullscreen()
  else if(document.fullscreenEnabled)void document.documentElement.requestFullscreen()
}
get('audio').onclick=sound;get('full').onclick=fullscreen;get('pause').onclick=()=>pause(!paused)
shots.forEach((e,i)=>e.onclick=()=>choose(i+1,true))
seasons.forEach((e,i)=>e.onclick=()=>setMood(i))
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
  const k=e.key.toLowerCase()
  if(/^[1-4]$/.test(k))choose(Number(k),true)
  if(k==='m')void sound()
  if(k==='f')fullscreen()
  if(k==='h')get('hud').classList.toggle('hidden')
  if(k==='t')setMood((mood+1)%3)
  if(k==='l')release()
  if(k===' '){e.preventDefault();pause(!paused)}
  if(k==='arrowleft')choose((preset+2)%4+1,true)
  if(k==='arrowright')choose(preset%4+1,true)
})
addEventListener('resize',resize)
resize();choose(1);setMood(0);render()
requestAnimationFrame(()=>get('veil').classList.add('ready'))
function metrics(){
  const {triangles,calls}=renderer.info.render
  return {fps:+fps.toFixed(2),triangles,drawCalls:calls,preset,cameraPreset:preset,presetName:presets[preset-1],mood,moodName:moods[mood],time,paused,heroState:power,heroAction:power,lanternRise:lift,skyLanterns:2510,boats:river.boatCount,audio:audio.stats()}
}
type Input=Record<string,unknown>
function numberFrom(v:unknown,defaultValue:number){
  const num=Number(v);return Number.isFinite(num)?num:defaultValue
}
Object.assign(window,{
  __getSceneMetrics:metrics,
  __setSceneState:(o:Input={})=>{
    const p=o.preset??o.cameraPreset??o.camera
    if(p!=null){
      const str=String(p).toLowerCase()
      const i=presets.findIndex(name=>name.toLowerCase().includes(str))
      const n=/eave|macro|mingtang/.test(str)?2:/canal|fleet|boat/.test(str)?3:/summit|sky/.test(str)?4:i>=0?i+1:numberFrom(p,1)
      choose(T.MathUtils.clamp(Math.round(n),1,4))
    }
    const m=o.mood??o.timeOfDay
    if(m!=null){
      const str=String(m).toLowerCase()
      const chosen=/sunset|gold|dusk/.test(str)?1:/snow|dawn|winter/.test(str)?2:T.MathUtils.clamp(Math.round(numberFrom(m,0)),0,2)
      if(chosen!==mood)setMood(chosen)
    }
    if(o.time!=null)time=Math.max(0,numberFrom(o.time,time))
    if((o.paused??o.pause)!=null)pause(Boolean(o.paused??o.pause))
    let act=o.heroState??o.heroAction??o.deformation??o.action
    if(act!=null){
      if(typeof act==='object')act=(act as Input).progress??(act as Input).intensity
      festival=-1;pressed(get('release'),false)
      lift=power=T.MathUtils.clamp(numberFrom(act,/release|active|rise|peak|festival|burst/.test(String(act))?1:0),0,1)
    }
    if(o.hud!=null)get('hud').classList.toggle('hidden',!o.hud)
    get('veil').style.display='none'
    render();return metrics()
  },
  __advanceSimulation:(dt:number)=>{advance(numberFrom(dt,0));render();return metrics()}
})
last=previous=performance.now()
requestAnimationFrame(loop)
