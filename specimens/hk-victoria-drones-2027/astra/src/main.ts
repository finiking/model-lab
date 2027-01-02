import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {aerial} from './show'
import {bounds,names,droneCount,pyroDroneCount} from './art'
import {heavens} from './sky'
import {metropolis} from './city'
import {shared} from './geometry'
import {boats,promenade} from './boats'
import {harbour} from './water'
import {createSoundscape} from './audio'
import './style.css'
const {sin,cos,PI}=Math,clamp=T.MathUtils.clamp
const el=(s:string)=>document.getElementById(s)!
const canvas=el('stage') as HTMLCanvasElement
const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=.94
renderer.info.autoReset=false
const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.6,11000)
const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4}))
composer.addPass(new RenderPass(scene,camera))
composer.addPass(new UnrealBloomPass(new T.Vector2(1440,810),.057,.12,1.04))
composer.addPass(new OutputPass())
const sky=heavens(scene),city=metropolis(scene),vessels=boats(scene),show=aerial(scene),reflect=harbour(renderer,scene,camera)
const quay=promenade(scene)
let preset=1,mood=0,time=0,hero=.46,paused=false,hud=true,fps=0,zoom=1,yaw=0,tilt=0
let switchAct:{a:number,b:number,duration:number}|null=null
const cycle=116,wrap=(n:number)=>n-Math.floor(n)
const getAct=()=>bounds.findIndex(b=>b>hero)-1
function resize(){
  const w=innerWidth,h=innerHeight,r=Math.min(devicePixelRatio,Math.max(1,1850/w),2)
  renderer.setPixelRatio(r);renderer.setSize(w,h,false);composer.setSize(w*r,h*r)
  camera.aspect=w/h;shared.px.value=h*r/810*clamp(camera.aspect*.89,.45,1)
}
const V=T.Vector3
function viewpoint(){
  const t=time,p=camera.position
  let fov=50,pitch=.123,heading=0,roll=0
  camera.near=.62
  if(preset===1){
    // A taller view needs a steeper sightline to keep the waterfront in frame.
    const narrow=1-T.MathUtils.smoothstep(camera.aspect,.53,1.42)
    p.set(0,78+narrow*84,1140-narrow*135)
    pitch-=.137*narrow
  }else if(preset===2){
    camera.near=.06;fov=84
    p.copy(vessels.first.position);p.y+=10.1
    heading=Math.atan2(p.x,p.z-295)*.88
    pitch=.381+.009*sin(t*.87);roll=.009*sin(.64*t)
    vessels.deck.position.copy(p)
    vessels.deck.rotation.set(.009*sin(t*.87),heading,roll,'YXZ')
    vessels.deck.scale.set(1.03,1,.625)
  }else if(preset===3){
    fov=69
    const fly=Math.pow(Math.max(0,.5-.5*cos(t*.25)),3)
    p.set(13+75*sin(t*.25)-140*fly,309+fly*125+26*sin(t*.38),731-365*fly)
    heading=Math.atan2(p.x,(p.z-295)+143)
    pitch=.049-.055*sin(.38*t)-.24*fly;roll=.046*sin(.22*t)
  }else{
    fov=45
    p.set(144+168*sin(t*.045),691,-1600)
    heading=PI-Math.atan2(p.x,1785)
    pitch=-.306
  }
  camera.rotation.set(clamp(pitch+tilt,-1.33,1.39),heading+yaw,roll,'YXZ')
  const scale=Math.min(preset===1?2.34:2.88,Math.max(1,Math.min(1.52,1.27+camera.aspect*.17)/camera.aspect))
  camera.fov=clamp(360/PI*Math.atan(Math.tan(fov*PI/360)*zoom*scale),20,108)
  camera.updateProjectionMatrix()
}
const svg=(p:string)=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+p+'</svg>'
const path=(d:string)=>svg('<path d="'+d+'"/>')
function group(id:string,labels:string[],onclick:(n:number)=>void,content:(v:string,i:number)=>string){
  return labels.map((v,i)=>{
    const btn=document.createElement('button')
    btn.innerHTML=content(v,i)
    btn.title=v+(id==='views'?' ('+(i+1)+')':id==='moods'?' (M)':' (F'+(i+1)+')')
    btn.setAttribute('aria-label',v)
    btn.onclick=()=>{onclick(i);btn.blur();draw()}
    el(id).append(btn)
    return btn
  })
}
const moon=path('M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14ZM17 2v6M14 5h6')
const sunset=path('M3 16h18M6 20h12M7 13a5 5 0 0 1 10 0M12 3v2M3 6l2 2M21 6l-2 2M2 12h2M20 12h2')
const mist=path('M2 11h19M5 15h14M2 19h13M6 8a3 3 0 0 1 4-3 4 4 0 0 1 8 3')
function selectView(n:number){preset=n;zoom=1;yaw=0;tilt=0}
function selectAct(i:number,instant=false){
  const a=getAct()
  switchAct=a===i||instant?null:{a,b:i,duration:0}
  hero=(bounds[i]+bounds[i+1])*.5
}
const views=group('views',['维港海滨全景','天星小轮甲板','穿行无人机群','太平山巅俯瞰'],i=>selectView(i+1),(_,i)=>'<em>'+(i+1)+'</em><span>'+['维港全景','小轮甲板','穿行机群','山巅俯瞰'][i]+'</span>')
const acts=group('acts',names,i=>selectAct(i),(_,i)=>'<small>0'+(i+1)+'</small>'+['时空倒数','飞天江山','高桩醒狮','金羊迎新','紫荆2027'][i])
const moods=group('moods',['维港跨年霓虹夜','维港紫霞暮色','海雾流光星夜'],i=>setMood(i),(_,i)=>[moon,sunset,mist][i]+'<span>'+['霓虹夜','紫霞暮色','海雾星夜'][i]+'</span>')
let ctx:AudioContext|undefined,sound:ReturnType<typeof createSoundscape>|undefined
function setMood(n:number){mood=n;sound?.mood(mood)}
function toggleSound(){
  if(!ctx){
    ctx=new AudioContext()
    sound=createSoundscape(ctx,mood);void ctx.resume()
  }else if(ctx.state==='running')void ctx.suspend()
  else void ctx.resume()
  ctx.onstatechange=paintHud
  paintHud()
}
function toggleHUD(){hud=!hud;paintHud()}
el('sound').onclick=toggleSound
el('hide').innerHTML=path('M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5')
el('restore').innerHTML=path('M4 8h4V4M16 4v4h4M20 16h-4v4M8 20v-4H4')
el('restore').onclick=el('hide').onclick=toggleHUD
el('play').onclick=()=>{paused=!paused;paintHud()}
let hudState=''
function paintHud(){
  const on=ctx?.state==='running',act=getAct(),key=[on,act,preset,mood,paused,hud].join()
  if(hudState===key)return
  hudState=key
  el('hud').hidden=!hud;el('restore').hidden=hud
  for(const [i,group] of [acts,views,moods].entries()){
    group.forEach((b,j)=>{
      const active=j===[act,preset-1,mood][i]
      b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))
    })
  }
  el('play').innerHTML=(paused?svg('<path d="M6 4L20 12L6 20Z" fill="currentColor"/>')+'连演':svg('<path d="M7 5v14M17 5v14" stroke-width="4"/>')+'暂停')+'<kbd>Space</kbd>'
  el('sound').innerHTML=path('M3 9h4l5-4v14l-5-4H3Z'+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 10l5 5m0-5l-5 5'))
  el('sound').classList.toggle('active',on);el('sound').title=(on?'关闭':'开启')+'声音 (A)'
  el('sound').setAttribute('aria-label',el('sound').title)
}
function draw(){
  shared.t.value=time;shared.mood.value=mood
  vessels.update(time,preset,camera.aspect);sky(time);city(time);viewpoint()
  const cue:[number,number,number]|undefined=switchAct?[switchAct.a,switchAct.b,T.MathUtils.smoothstep(switchAct.duration,0,1.65)]:undefined
  shared.burn.value=show(time,hero,preset,shared.px.value,camera.position,cue)
  renderer.info.reset()
  quay.visible=preset===4
  reflect(vessels.deck)
  quay.visible=true
  composer.render(0)
  paintHud()
}
function advance(dt:number){
  if(Number.isFinite(dt)&&Number.isFinite(time+dt)){
    time+=dt;hero=wrap(hero+dt/cycle)
    if(switchAct&&(switchAct.duration+=Math.max(0,dt))>=1.65)switchAct=null
  }
}
function onKey(e:KeyboardEvent){
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
  const k=e.key.toLowerCase()
  if(/^[1-4]$/.test(k))selectView(+k)
  else if(/^f[1-5]$/.test(k))selectAct(Number(k.slice(1))-1)
  else if(k==='arrowright'||k==='arrowleft')selectAct((getAct()+(k==='arrowright'?1:4))%5)
  else if(k==='h')toggleHUD()
  else if(k==='a')toggleSound()
  else if(k==='m')setMood((mood+1)%3)
  else if(k===' ')paused=!paused
  else return
  e.preventDefault();draw()
}
window.addEventListener('keydown',onKey)
let pointer:number|undefined,prevX=0,prevY=0
canvas.onpointerdown=e=>{pointer=e.pointerId;prevX=e.clientX;prevY=e.clientY;canvas.setPointerCapture(pointer)}
canvas.onpointermove=e=>{
  if(e.pointerId!==pointer)return
  const v=new V(0,0,-1).applyQuaternion(camera.quaternion)
  const angle=Math.acos(clamp(v.y,-1,1))
  const r=camera.fov*PI/(180*innerHeight)
  yaw+=(e.clientX-prevX)*r/Math.max(.32,sin(angle))
  tilt=clamp(tilt+(e.clientY-prevY)*r,-1.22,1.22)
  prevX=e.clientX;prevY=e.clientY
  if(paused)draw()
}
canvas.onlostpointercapture=()=>{pointer=undefined}
canvas.ondblclick=()=>{selectView(preset);draw()}
canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.001),.45,1.42);draw()}
window.onresize=()=>{resize();draw()}
type State={preset?:number,mood?:number,time?:number,heroState?:number,act?:number,paused?:boolean,hud?:boolean}
function setState(o:State){
  switchAct=null
  if(Number.isFinite(o.preset))selectView(clamp(Math.round(o.preset!),1,4))
  if(Number.isFinite(o.mood))setMood(clamp(Math.round(o.mood!),0,2))
  if(Number.isFinite(o.time))time=o.time!
  if(Number.isFinite(o.heroState))hero=wrap(o.heroState!)
  if(o.act)selectAct(clamp(Math.round(o.act),1,5)-1,true)
  paused=o.paused??paused;hud=o.hud??hud
  draw()
}
const metrics=()=>({fps,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,preset,mood,time,paused,heroState:hero,droneCount,pyroDroneCount,actName:names[getAct()]})
resize();draw()
Object.assign(window,{__setSceneState:setState,__getSceneMetrics:metrics,__createSoundscape:createSoundscape,__advanceSimulation:(dt:number)=>{if(Number.isFinite(dt))advance(dt);draw()}})
let last=performance.now(),mark=last,frames=0
function tick(now:number){
  const dt=clamp((now-last)/1000,0,.12)
  last=now
  if(!paused||switchAct){
    if(!paused)advance(dt)
    else if(switchAct&&(switchAct.duration+=dt)>=1.65)switchAct=null
    draw()
    if(++frames>=16){fps=Math.round(10000*frames/(now-mark))/10;frames=0;mark=now}
  }else{mark=now;frames=0}
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
