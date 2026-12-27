import "./style.css"
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {v,bronzeMaps, type P} from './art'
import {createTree} from './tree'
import {createSea} from './sea'
import {createArmillary} from './armillary'
import {createSuns} from './solar'
import {cloudTexture,createWorld} from './world'
import {Atmosphere} from './audio'
import {createCrows} from './crows'

const canvas=document.querySelector<HTMLCanvasElement>('#scene')!
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
renderer.setSize(innerWidth,innerHeight)
renderer.outputColorSpace=T.SRGBColorSpace
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.1
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(41,innerWidth/innerHeight,.12,380)
const orbit=new OrbitControls(camera,canvas)
orbit.enablePan=false
orbit.minDistance=5;orbit.maxDistance=78;orbit.minPolarAngle=.14;orbit.maxPolarAngle=1.87
orbit.rotateSpeed=.49;orbit.zoomSpeed=.66
const audio=new Atmosphere()
const {metal,gold}=bronzeMaps(renderer.capabilities.getMaxAnisotropy())
const tex=cloudTexture()
scene.fog=new T.FogExp2(0x86a6aa,.0047)
const skyLight=new T.HemisphereLight(0xffedcc,0x72a7c5,1.56)
const key=new T.DirectionalLight(0xffcf84,2.53)
key.position.set(12,28,13);key.target.position.set(0,8,0)
key.castShadow=true
key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-21,right:21,top:20,bottom:-20,near:.5,far:64})
key.shadow.normalBias=.035;key.shadow.bias=-.00024
const rim=new T.DirectionalLight(0xffaf56,4.2)
rim.position.set(5,12,-21)
const fill=new T.DirectionalLight(0x79dbff,1.04)
fill.position.set(-21,6,3)
const magma=new T.PointLight(0xff770d,25,13,1.65)
magma.position.set(0,3.35,5.28)
scene.add(skyLight,key,key.target,rim,fill,magma)
const world=createWorld(scene,tex,metal)
const crows=createCrows(scene)
const sea=createSea(scene)
const tree=createTree(scene,metal,gold)
const armillary=createArmillary(scene,metal,gold)
const suns=createSuns(scene,tex)
const moods=['Dawn of Tanggu','Solar Eclipse Solstice','Mythic Starry Tide']
const names=['Hero Sea-to-Sky','Whirlpool Roots','Perched Suns Crown','Celestial Armillary Summit']
const views:{pos:P,at:P,fov:number}[]=[
  {pos:[0,13.34,45.1],at:[0,10.19,0],fov:40.5},
  {pos:[-7.45,9.36,21.86],at:[.2,2.96,1.3],fov:41.2},
  {pos:[-11.43,12.95,22.67],at:[.13,17.11,1],fov:38.4},
  {pos:[10.42,17.37,16.78],at:[.52,11.73,.3],fov:40}
]
let direction=1
let preset=1,mood=0,hero=.25,time=8,paused=false
let fps=0,lastFrame=0,fpsBase=0,frameCount=0
let flight:{from:T.Vector3,at:T.Vector3,fov:number,start:number}|undefined
function fov(x:number){return Math.max(x,2*Math.atan(Math.tan(x*Math.PI/360)*1.54/camera.aspect)*180/Math.PI)}
function aim(p:number,animate=false){
  preset=Math.min(4,Math.max(1,p))
  if(animate){
    flight={from:camera.position.clone(),at:orbit.target.clone(),fov:camera.fov,start:performance.now()}
  }else{
    flight=undefined
    const view=views[preset-1]
    camera.position.set(...view.pos);orbit.target.set(...view.at)
    camera.fov=fov(view.fov);camera.updateProjectionMatrix();orbit.update()
  }
}
function atmosphere(m:number){
  mood=m;audio.setMood(m)
  skyLight.color.setHex([0xffe3bb,0xffb999,0xa8d6ff][m])
  skyLight.groundColor.setHex([0x448fa3,0x94668b,0x348ecd][m])
  skyLight.intensity=[1.09,.70,.94][m]
  key.color.setHex([0xffcf84,0xff7a46,0xffdc9a][m])
  key.intensity=[2.13,1.74,1.06][m]
  rim.color.setHex([0xffaf56,0xff3311,0x37a4ff][m])
  rim.intensity=[3.14,3.42,3.5][m]
  fill.color.setHex([0x79dbff,0x9b7dce,0x2edfff][m])
  magma.color.setHex([0xff770d,0xff2008,0x17d7ff][m])
  scene.fog!.color.setHex([0x86a6aa,0x962c2d,0x184e8b][m])
}
function render(){
  world(time,mood);sea(time,mood);tree(time,mood);armillary(time,mood);suns(time,mood,hero,direction);crows(time)
  camera.position.y=Math.max(.92,camera.position.y)
  camera.lookAt(orbit.target)
  renderer.render(scene,camera)
}
function advance(dt:number){
  time+=dt
  const theta=Math.asin((hero-.5)*2)+dt*.019*direction
  if(Math.cos(theta)<0)direction*=-1
  hero=.5+.5*Math.sin(theta)
}
function frame(now:number){
  requestAnimationFrame(frame)
  const delta=lastFrame?Math.min(.1,(now-lastFrame)/1000):0
  lastFrame=now
  if(!paused)advance(delta)
  if(flight){
    const to=views[preset-1],p=Math.min(1,Math.max(0,(now-flight.start)/1560))
    const t=p*p*p*(10-15*p+6*p*p)
    camera.position.lerpVectors(flight.from,v(...to.pos),t)
    orbit.target.lerpVectors(flight.at,v(...to.at),t)
    camera.fov=flight.fov+(fov(to.fov)-flight.fov)*t
    camera.updateProjectionMatrix()
    orbit.update()
    if(p===1){flight=undefined;dirty=true}
  }
  if(paused&&!flight&&!dirty)return
  render();dirty=false
  if(paused)return
  if(!fpsBase)fpsBase=now
  if(now-fpsBase>=500){
    fps=+(frameCount*1000/(now-fpsBase)).toFixed(1);fpsBase=now;frameCount=0
  }
  frameCount++
}
let dirty=true
orbit.addEventListener('start',()=>flight=undefined)
orbit.addEventListener('change',()=>{dirty=true})
window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.fov=fov(views[preset-1].fov);camera.updateProjectionMatrix()
  renderer.setSize(innerWidth,innerHeight);dirty=true
})
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
function resolve(x:unknown,list:string[],base:number){
  if(typeof x==='number'||Number.isFinite(Number(x)))return clamp(Math.floor(Number(x)),base,list.length-1+base)
  const val=String(x).toLowerCase()
  const index=list.findIndex(n=>n.toLowerCase().includes(val))
  if(index>=0)return index+base
  return base
}
function setSceneState(o:Record<string,unknown>={}){
  const cameraChoice=o.preset??o.cameraPreset??o.camera
  const mode=o.mood??o.timeOfDay
  if(cameraChoice!==undefined)aim(resolve(cameraChoice,names,1))
  if(mode!==undefined)atmosphere(resolve(mode,moods,0))
  const newHero=o.hero??o.heroState??o.deformation??o.action
  if(newHero!==undefined){hero=clamp(Number(newHero)||0);direction=1}
  if(o.time!==undefined)time=Number(o.time)||0
  if((o.paused??o.pause)!==undefined)paused=Boolean(o.paused??o.pause)
  syncUI()
  render()
}
Object.assign(window,{
  __setSceneState:setSceneState,
  __advanceSimulation:(dt:number)=>{advance(+dt||0);render()},
  __getSceneMetrics:()=>({fps,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,
    preset,camera:names[preset-1],mood:moods[mood],moodIndex:mood,hero,heroState:hero,paused,time})
})
const $=(id:string)=>document.getElementById(id)!
const stops=document.querySelectorAll<HTMLButtonElement>('.stops button')
const skyButtons=document.querySelectorAll<HTMLButtonElement>('#skyOptions button')
const story=$('story') as HTMLDialogElement
function syncUI(){
  stops.forEach((b,i)=>b.setAttribute('aria-current',String(i+1===preset)))
  skyButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mood)))
  $('viewName').textContent=names[preset-1];$('moodName').textContent=moods[mood]
  $('play').querySelector('path')!.setAttribute('d',paused?'M7 4l14 9-14 9Z':'M9 5v16m8-16v16')
  $('play').title=(paused?'Resume':'Pause')+' motion (Space)'
  $('play').setAttribute('aria-label',paused?'Resume motion':'Pause motion')
}
function skyMenu(open=false){
  $('skyOptions').hidden=!open
  $('sky').setAttribute('aria-expanded',String(open))
}
function selectView(n:number){aim(n,true);syncUI();skyMenu()}
function selectMood(n:number){atmosphere(n);syncUI();skyMenu();dirty=true}
function toggleMotion(){paused=!paused;lastFrame=0;fpsBase=0;frameCount=0;syncUI()}
async function toggleAudio(){
  const active=await audio.toggle()
  $('audio').setAttribute('aria-pressed',String(active))
  $('audio').querySelector('span')!.textContent=active?'SOUND ON':'SOUND OFF'
}
async function fullscreen(){
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
}
function guide(){if(story.open)story.close();else story.showModal()}
$('sky').onclick=()=>skyMenu($('skyOptions').hidden)
$('audio').onclick=toggleAudio
$('play').onclick=toggleMotion
$('full').onclick=fullscreen
$('guide').onclick=guide
$('close').onclick=guide
document.addEventListener('pointerdown',e=>{
  if(!(e.target as Element)?.closest('.mood'))skyMenu()
})
story.addEventListener('click',e=>{
  const b=story.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)story.close()
})
stops.forEach((b,i)=>b.onclick=()=>selectView(i+1))
skyButtons.forEach((b,i)=>b.onclick=()=>selectMood(i))
window.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
  const k=e.key.toLowerCase()
  if(k==='i')guide()
  if(story.open)return
  if(k==='escape')skyMenu()
  if(['1','2','3','4'].includes(k))selectView(Number(k))
  if(k===' '){
    if(e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))return
    e.preventDefault();toggleMotion()
  }
  if(k==='a')selectMood((mood+1)%3)
  if(k==='m')toggleAudio()
  if(k==='f')fullscreen()
  if(k==='h')document.body.classList.toggle('clean')
})
aim(1);atmosphere(0);syncUI();render()
requestAnimationFrame(frame)
