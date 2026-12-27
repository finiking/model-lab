import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {createFleet} from './fleet'
import {createCosmos} from './cosmos'
import {DeepSpaceAudio,measureSound} from './audio'
import './fleet.css'

const $=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
const canvas=$<HTMLCanvasElement>('#universe')
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false})
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5))
renderer.setSize(innerWidth,innerHeight,false)
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.info.autoReset=false
const scene=new T.Scene(), camera=new T.PerspectiveCamera(39,innerWidth/innerHeight,.3,6000)
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.085
controls.minDistance=2.6;controls.maxDistance=670;controls.zoomSpeed=.78;controls.rotateSpeed=.55;controls.panSpeed=.7
const sky=createCosmos(renderer,scene)
const fleet=createFleet(renderer,scene)
const sun=new T.DirectionalLight(0xffeee3,3.15)
sun.position.set(-72,102,62);sun.target.position.set(-10,0,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-58,right:58,top:58,bottom:-58,near:.5,far:270});sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias=.045;sun.shadow.bias=-.00014
const rim=new T.DirectionalLight(0xa0c3ff,2.2);rim.position.set(38,33,-63)
scene.add(sun,sun.target,rim,new T.HemisphereLight(0xb3c9e2,0x3e4657,.77))
const rt=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4})
const composer=new EffectComposer(renderer,rt)
composer.addPass(new RenderPass(scene,camera))
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.26,.24,.96)
composer.addPass(bloom)
const optics=new ShaderPass({
  uniforms:{tDiffuse:{value:null},pixel:{value:new T.Vector2(1/innerWidth,1/innerHeight)},uTime:{value:0}},
  vertexShader:`varying vec2 screen;void main(){screen=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 pixel;uniform float uTime;varying vec2 screen;
    vec3 opticalHighlight(vec3 c){vec3 over=max(c-vec3(1.16),vec3(0.));return 2.2*over/(over+vec3(2.2));}
    void main(){
      vec3 col=texture2D(tDiffuse,screen).rgb,streak=vec3(0.);
      for(int i=1;i<=4;i++){
        vec2 off=vec2(float(i*i)*pixel.x,0.);vec3 a=texture2D(tDiffuse,screen+off).rgb,b=texture2D(tDiffuse,screen-off).rgb;
        streak+=(opticalHighlight(a)+opticalHighlight(b))/float(1+i);
      }
      col+=streak*vec3(.021,.031,.041);
      vec2 v=screen-.5;col*=1.-.19*dot(v,v)*2.;
      float grain=fract(sin(dot(gl_FragCoord.xy+mod(floor(uTime*8.),127.),vec2(12.9898,78.233)))*43758.5453)-.5;
      col+=grain*(.00052+.0035*min(.45,dot(col,vec3(.21,.72,.07))));
      gl_FragColor=vec4(max(col,vec3(0.)),1.);
    }`
})
composer.addPass(optics);composer.addPass(new OutputPass())
const audio=new DeepSpaceAudio()
const views=['hero','flagship','vanguard','wake'] as const
const phases=['dust','void','braking'] as const
type View=typeof views[number]
type Phase=typeof phases[number]
type Vec=[number,number,number]
type Options={view?:View,weather?:Phase,speedBoost?:boolean,hudHidden?:boolean,time?:number,autoOrbit?:boolean}
type Shot={p:Vec,t:Vec,fov:number}
const shots:Record<View,Shot>={
  hero:{p:[-59.5,18.4,55.2],t:[45,-6.4,-1],fov:41},
  flagship:{p:[-30,-7.5,50.6],t:[-13,-.30,18.8],fov:44},
  vanguard:{p:[349.856,2.258,-16.152],t:[347.056,1.834,-17.544],fov:50},
  wake:{p:[64,368,173],t:[143,-1,-16],fov:35}
}
let view:View='hero',weather:Phase='dust',speedBoost=false,hudHidden=false,autoOrbit=true
let simTime=0,clockManual=false,speed=1,fps=0,dust=1,brake=0,lastDrift=0
let transition:{from:T.Vector3,look:T.Vector3,fov:number,t:number}|null=null
const yAxis=new T.Vector3(0,1,0),temp=new T.Vector3()
const actualFov=()=>Math.min(85,shots[view].fov+(camera.aspect<1.25?(1.25-camera.aspect)*35:0))
function updateFov(fov:number){if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}}
function setShot(id:View,animated:boolean){
  view=id;lastDrift=0
  camera.near=id==='vanguard'?.018:.3
  controls.minDistance=id==='vanguard'?.16:2.6;controls.maxDistance=670
  camera.updateProjectionMatrix()
  transition=animated?{from:camera.position.clone(),look:controls.target.clone(),fov:camera.fov,t:0}:null
  if(!animated){
    controls.enableDamping=false;controls.update();controls.enableDamping=true
    camera.position.fromArray(shots[view].p);controls.target.fromArray(shots[view].t);updateFov(actualFov());controls.update()
  }
}
function render(){
  const boost=(speed-1)/3
  fleet.update(simTime,dust,brake,boost,2*Math.tan(T.MathUtils.degToRad(camera.fov/2))/Math.max(1,canvas.height))
  sky(simTime,dust,camera,boost);optics.uniforms.uTime.value=simTime
  const km=56*(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.position.distanceTo(controls.target)/innerHeight)*.1
  $('#scale').textContent=km>=1?km.toFixed(1)+' KM':Math.round(km*1000)+' M'
  renderer.info.reset();composer.render(0)
}
function advance(dt:number,instant=false){
  dt=Math.max(0,dt)
  const targetSpeed=speedBoost?4:1,old=speed,decay=Math.exp(-dt*2)
  simTime+=targetSpeed*dt+(old-targetSpeed)*(1-decay)*.5
  speed=targetSpeed+(old-targetSpeed)*decay
  const d=weather==='dust'?1:weather==='braking'?.34:0,b=weather==='braking'?1:0
  const ease=instant?1:1-Math.exp(-dt*3.8);dust+=(d-dust)*ease;brake+=(b-brake)*ease
  if(transition){
    transition.t=Math.min(1,transition.t+dt/1.35)
    const t=transition.t,k=t*t*(3-2*t)
    const targetPos=temp.fromArray(shots[view].p);camera.position.lerpVectors(transition.from,targetPos,k)
    controls.target.lerpVectors(transition.look,temp.fromArray(shots[view].t),k)
    updateFov(T.MathUtils.lerp(transition.fov,actualFov(),k))
    if(t>=1)transition=null
  } else if(autoOrbit){
    const drift=.043*Math.sin(simTime*.048)
    camera.position.sub(controls.target).applyAxisAngle(yAxis,drift-lastDrift).add(controls.target);lastDrift=drift
  }
  controls.update();render()
}
function updateUI(){
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.view===view)))
  document.querySelectorAll<HTMLButtonElement>('[data-phase]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.phase===weather)))
  $('#speed').setAttribute('aria-pressed',String(speedBoost));$('#speed b').textContent=speedBoost?'4×':'1×'
  $('#speed').title=speedBoost?'空格 · 返回慢镜':'空格 · 巡航加速'
  $('#audio').setAttribute('aria-pressed',String(audio.active));$('#interface').classList.toggle('hidden',hudHidden)
}
function phase(p:Phase){weather=p;audio.phase(p==='dust'?1:p==='braking'?.34:0,p==='braking'?1:0)}
function cyclePhase(){phase(phases[(phases.indexOf(weather)+1)%3])}
function interact(){clockManual=false}
async function sound(){await audio.toggle();audio.phase(dust,brake);updateUI()}
function setState(o:Options){
  if(!o)return
  if(typeof o.time==='number'&&Number.isFinite(o.time)){clockManual=true;simTime=Math.max(0,o.time)}
  if(typeof o.autoOrbit==='boolean')autoOrbit=o.autoOrbit
  if(o.view&&views.includes(o.view))setShot(o.view,false)
  else if(o.time!==undefined&&autoOrbit)setShot(view,false)
  if(o.weather&&phases.includes(o.weather))phase(o.weather)
  if(typeof o.speedBoost==='boolean')speedBoost=o.speedBoost
  if(typeof o.hudHidden==='boolean')hudHidden=o.hudHidden
  speed=speedBoost?4:1;advance(0,true);updateUI()
}
Object.assign(window,{
  __setDioramaState:setState,
  __advanceSimulation:(dt:number)=>{if(Number.isFinite(dt)){clockManual=true;advance(dt)}},
  __setCameraPose:(pos:Vec,target:Vec)=>{
    if(!Array.isArray(pos)||!Array.isArray(target)||pos.length!==3||target.length!==3||![...pos,...target].every(Number.isFinite))return
    const distance=Math.hypot(pos[0]-target[0],pos[1]-target[1],pos[2]-target[2])
    if(distance<=0)return
    transition=null;autoOrbit=false;controls.enableDamping=false;controls.update();controls.enableDamping=true
    controls.minDistance=Math.min(controls.minDistance,distance);controls.maxDistance=Math.max(controls.maxDistance,distance)
    camera.position.fromArray(pos);controls.target.fromArray(target);controls.update();render()
  },
  __getDioramaMetrics:()=>({fps,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,weather,view,shipCount:fleet.count}),
  __measureFleetSound:measureSound
})
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{interact();setShot(b.dataset.view as View,true);updateUI()})
document.querySelectorAll<HTMLButtonElement>('[data-phase]').forEach(b=>b.onclick=()=>{interact();phase(b.dataset.phase as Phase);updateUI()})
$('#audio').onclick=()=>{interact();void sound()}
$('#hide').onclick=()=>{interact();hudHidden=true;updateUI();canvas.focus()}
$('#speed').onclick=()=>{interact();speedBoost=!speedBoost;updateUI()}
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  const n=['Digit1','Digit2','Digit3','Digit4'].indexOf(e.code)
  if(n<0&&!['Space','KeyM','KeyH','Escape'].includes(e.code))return
  interact()
  if(n===2&&(e.shiftKey||view==='vanguard'))cyclePhase()
  else if(n>=0)setShot(views[n],true)
  if(e.code==='KeyM')void sound()
  if(e.code==='KeyH')hudHidden=!hudHidden
  if(e.code==='Escape')hudHidden=false
  if(e.code==='Space'){e.preventDefault();speedBoost=!speedBoost}
  updateUI()
})
controls.addEventListener('start',()=>{interact();transition=null})
let downX=0,downY=0
canvas.onpointerdown=e=>{downX=e.clientX;downY=e.clientY}
canvas.onpointerup=e=>{if(hudHidden&&Math.hypot(e.clientX-downX,e.clientY-downY)<4){hudHidden=false;updateUI()}}
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;updateFov(actualFov());camera.updateProjectionMatrix()
  renderer.setSize(innerWidth,innerHeight,false);composer.setSize(innerWidth,innerHeight)
  optics.uniforms.pixel.value.set(1/canvas.width,1/canvas.height);render()
})
setShot('hero',false);updateUI();render();$('#loading').textContent=''
let previous=performance.now(),interval=0,frames=0
function frame(now:number){
  const elapsed=(now-previous)/1000;previous=now
  if(!clockManual&&elapsed>=0){advance(Math.min(.24,elapsed));interval+=elapsed;frames++
    if(interval>=.65){fps=Math.round(100*frames/interval)/100;interval=0;frames=0}}
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
