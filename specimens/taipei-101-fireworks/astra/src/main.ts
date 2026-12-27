import './style.css'
import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {scene,camera,u,V,PI,TAU} from './core'
import {tower} from './tower'
import {landscape} from './sky'
import {city} from './city'
import {gallery,altitude} from './gallery'
import {fireworks,duration} from './fireworks'
import {createSound,createSoundscape} from './audio'
const id=(s:string)=>document.getElementById(s)!
const canvas=id('city') as HTMLCanvasElement
const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false})
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07
renderer.info.autoReset=false
const target=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4})
const fx=new EffectComposer(renderer,target)
fx.addPass(new RenderPass(scene,camera))
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.137,.29,.91)
// Bound the HDR extraction before the wide convolution spreads isolated hot pixels.
bloom.materialHighPassFilter.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('float v = luminance','texel = clamp(texel, vec4(0.), vec4(4.)); float v = luminance')
}
fx.addPass(bloom)
fx.addPass(new OutputPass())
const key=new T.DirectionalLight(0xdde9ff,2.05)
key.position.set(290,490,350)
const flare=new T.DirectionalLight(0xff8365,0)
flare.position.set(-501,390,141)
scene.add(key,flare,new T.HemisphereLight(0xa4baf4,0x8c6a65,1.09))
const sky=landscape(),streets=city(),towerState=tower(),damper=gallery(),show=fireworks(),audio=createSound(()=>hero)
const cameras=['象山远眺','信义仰望','阻尼球观景','云端俯瞰']
const moods=['跨年烟火夜','象山暮色','云雾星宵']
const icons=[
 '<path d="M20.8 14.1A9 9 0 0 1 9.9 3.2 9 9 0 1 0 20.8 14.1Z"/><path d="m16 2 .8 2.8L20 6l-3.2.9L16 10l-1-3.1L12 6l3-1.2Z"/>',
 '<path d="M2 16h20M5 19h14M8 22h8M12 2v3m-8 6-2-1m20 0-2 1M5 5l2 2m12-2-2 2M6 16a6 6 0 1 1 12 0"/>',
 '<path d="M5 17a4 4 0 0 1-.1-8 6 6 0 0 1 11.7 1 3.55 3.55 0 1 1 1 7H5ZM7 20h10M18 3v4m-2-2h4"/>'
]
let preset=1,mood=0,time=0,hero=.556,paused=false,hud=true,sound=false
let azimuth=0,elevation=0,zoom=1,fireworksParticles=0,fps=0
const cameraButtons=cameras.map((name,i)=>{
 const btn=document.createElement('button');btn.innerHTML='<span>0'+(i+1)+'</span>'+name
 btn.onclick=()=>set({preset:i+1});id('cameras').append(btn);return btn
})
const moodButtons=moods.map((name,i)=>{
 const btn=document.createElement('button');btn.innerHTML='<svg viewBox="0 0 24 24">'+icons[i]+'</svg>';btn.setAttribute('aria-label',name+' · T')
 btn.onclick=()=>set({mood:i});id('weather').append(btn);return btn
})
for(let i=0;i<16;i++)id('spark').innerHTML+='<path transform="rotate('+22.5*i+' 18 18)" d="'+(i%2?'M18 6v4m0 3v1':'M18 3v1m0 3v5')+'"/>'
function ui(){
 cameraButtons.forEach((b,i)=>{b.classList.toggle('active',preset===i+1);b.setAttribute('aria-pressed',String(preset===i+1))})
 moodButtons.forEach((b,i)=>{b.classList.toggle('active',mood===i);b.setAttribute('aria-pressed',String(mood===i))})
 document.body.classList.toggle('clean',!hud)
 id('show').style.display='none'
 id('audio').classList.toggle('on',sound);id('audio').setAttribute('aria-pressed',String(sound))
}
const finite=(x:number,fallback=0)=>Number.isFinite(x)?x:fallback
const clamp=T.MathUtils.clamp
function orbit(){
 let focus=new V(0,263,0),from=new V(350,264,973),fov=42.75
 if(preset===2){focus.set(0,158,0);from.set(16,4.4,232);fov=86}
 if(preset===3){focus.set(2.1,altitude-.22,0);from.set(-.34,altitude+1.27,10.7);fov=54}
 if(preset===4){focus.set(0,343,0);from.set(168,735,363);fov=53}
 const dir=from.sub(focus),r=Math.max(.2,finite(dir.length(),10))
 const theta=finite(Math.atan2(dir.x,dir.z)+azimuth+(preset===4?time*.043:0))
 const base=finite(Math.acos(T.MathUtils.clamp(finite(dir.y/r),-1,1)),PI/2)
 const phi=clamp(finite(base+elevation,base),.035,PI-.035)
 const radius=clamp(finite(r*zoom,r),.2,4100)
 camera.position.setFromSphericalCoords(radius,phi,theta).add(focus)
 if(preset!==3)camera.position.y=Math.max(preset===2?3.4:preset===4?298:192,finite(camera.position.y,270))
 camera.lookAt(focus)
 camera.near=preset===3?.095:1.5
 camera.fov=Math.min(108,2*Math.atan(Math.tan(fov*PI/360)*Math.max(1,Math.min(1.59,1.13/camera.aspect)))*180/PI)
 camera.updateProjectionMatrix()
}
function render(){
 u.clockS.value=time;u.atmos.value=mood
 orbit()
 fireworksParticles=show(hero)
 flare.intensity=u.flash.value*(preset===3?.5:2.15)
 key.intensity=preset===3?.54:1.47
 bloom.strength=preset===3?.063:preset===2?.092:.139
 streets(time,hero);sky(preset,azimuth);towerState(time,hero,preset);damper(time,preset)
 renderer.info.reset();fx.render(0)
 id('progress').style.strokeDashoffset=String(1-hero)
}
type Options={preset?:number,mood?:number|string,time?:number,heroState?:number,paused?:boolean,hud?:boolean}
function set(o:Options){
 if(o.preset&&[1,2,3,4].includes(o.preset)){preset=o.preset;azimuth=0;elevation=0;zoom=1}
 if(o.mood!==undefined){
  const name=String(o.mood).toLowerCase()
  mood=/云|cloud|mist|fog|^2$/.test(name)?2:/暮|twilight|sunset|dusk|^1$/.test(name)?1:0
 }
 if(o.time!==undefined)time=clamp(finite(o.time),0,1e7)
 if(o.heroState!==undefined)hero=clamp(finite(o.heroState),0,1)
 if(o.paused!==undefined)paused=!!o.paused
 if(o.hud!==undefined)hud=!!o.hud
 if(o.paused!==undefined||o.heroState!==undefined||o.mood!==undefined)audio.sync(sound&&!paused,mood)
 last=performance.now()
 ui();render()
}
function advance(dt:number){
 dt=clamp(finite(dt),0,1e6)
 time+=dt;hero=(hero+dt/duration)%1
 render()
}
function metrics(){
 const {calls,triangles}=renderer.info.render
 return {fps,triangles,drawCalls:calls,preset,presetName:cameras[preset-1],mood,moodName:moods[mood],time,paused,heroState:hero,fireworksParticles}
}
const restart=()=>set({heroState:0,paused:false})
function toggleAudio(){sound=!sound;ui();audio.sync(sound&&!paused,mood);last=performance.now()}
id('audio').onclick=toggleAudio;id('launch').onclick=restart;id('hide').onclick=()=>set({hud:false});id('show').onclick=()=>set({hud:true})
window.onkeydown=e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
 const k=e.key.toLowerCase()
 if(k===' '){e.preventDefault();restart()}
 if(k==='t')set({mood:(mood+1)%3})
 if(k==='m')toggleAudio()
 if(k==='h')set({hud:!hud})
 if('1234'.includes(k))set({preset:+k})
}
let drag:{x:number,y:number,id:number,travel:number}|undefined
canvas.onpointerdown=e=>{
 drag={x:e.clientX,y:e.clientY,id:e.pointerId,travel:0}
 if(canvas.isConnected&&canvas.hasPointerCapture(e.pointerId)===false&&e.isTrusted)canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const dx=finite(e.clientX-drag.x),dy=finite(e.clientY-drag.y)
 drag.x=e.clientX;drag.y=e.clientY;drag.travel+=Math.abs(dx)+Math.abs(dy)
 azimuth=finite((azimuth-dx*.004)%TAU)
 if(preset===2)azimuth=clamp(azimuth,-.29,.17)
 elevation=clamp(finite(elevation-dy*.003),preset===3?-.29:preset===2?-1.07:preset===4?-.74:-1.24,preset===3?.28:preset===2?.007:preset===1?.16:.88)
 render()
}
canvas.onpointerup=e=>{
 if(!hud&&drag&&drag.travel<5)id('show').style.display='block'
 drag=undefined
}
canvas.onpointercancel=()=>drag=undefined
canvas.onwheel=e=>{
 e.preventDefault();zoom=clamp(finite(zoom*Math.exp(clamp(e.deltaY,-300,300)*.00091),1),preset===3?.63:preset===2?.76:.43,preset===3?1.14:preset===2?1.092:1.8);render()
}
function resize(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
 const d=Math.min(devicePixelRatio,1.6,2048/w)
 camera.aspect=w/h;u.px.value=Math.round(h*d)
 renderer.setSize(Math.round(w*d),Math.round(h*d),false)
 fx.setSize(Math.round(w*d),Math.round(h*d));render()
}
let last=performance.now(),start=last,frames=0
window.onresize=resize;ui();resize();last=start=performance.now()
function frame(now:number){
 if(!paused){
  advance(Math.max(0,(now-last)*.001));frames++
  if(now-start>=600){fps=Math.round(frames*10000/(now-start))/10;frames=0;start=now}
 }else{start=now;frames=0}
 last=now;requestAnimationFrame(frame)
}
Object.assign(window,{__setSceneState:set,__advanceSimulation:advance,__getSceneMetrics:metrics,__createSoundscape:createSoundscape})
requestAnimationFrame(frame)

