import * as T from 'three'
import './style.css'
import { makeBackdrop } from './backdrop'
import {makeMaterials,lightStudio,heat} from './materials'
import {flush,assemblyCount,type P,v} from './geometry'
import {makeStand,makeFloor} from './stand'
import {makeEngine,type Anchor} from './engine'
import {makePlume,makeRoutes,makeVents,makeSparks,makeGuides,type Weather} from './effects'
import {TestStandAudio,meterAudio} from './audio'
import {setNotes,type View} from './notes'

const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const stage=el('stage'),canvas=el<HTMLCanvasElement>('model')
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance',premultipliedAlpha:false})
renderer.setClearColor(0x000000,0)
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,70)
const env=lightStudio(renderer);scene.environment=env.texture;scene.environmentIntensity=.98
const backdrop=makeBackdrop(scene)
const m=makeMaterials()
const stand=makeStand(scene,m),floor=makeFloor(scene),engine=makeEngine(scene,m)
flush()
scene.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){o.castShadow=true;o.receiveShadow=true}})
const updatePlume=makePlume(engine.bell),updateFlow=makeRoutes(engine.routes),updateVents=makeVents(engine.root),updateSparks=makeSparks(engine.bell),guides=makeGuides(scene)
const ambient=new T.HemisphereLight(0xdceaff,0x636058,.73);scene.add(ambient)
function sun(x:number,y:number,z:number,c:number,strength:number){
  const l=new T.DirectionalLight(c,strength);l.position.set(x,y,z);scene.add(l);return l
}
const key=sun(-4.3,6.6,5.8,0xffedcf,2.30),rim=sun(3.0,3.7,-4.3,0xb5d9ff,2.25),fill=sun(4.7,.8,4.5,0xc7dbed,.94)
key.castShadow=true
Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.4,far:21})
key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00029;key.shadow.normalBias=.008;key.shadow.radius=2
const flare=new T.PointLight(0x7676ff,3.35,6.0,2);flare.position.set(0,-2.83,.20);scene.add(flare)
const firelight=new T.PointLight(0xff9248,.85,2.1,2);firelight.position.set(-.04,.25,.21);engine.chamber.add(firelight)

type Opts={weather?:Weather;view?:View;exploded?:boolean;explodeProgress?:number;ignite?:boolean;time?:number;autoOrbit?:boolean}
const state={weather:'staticfire' as Weather,view:'hero' as View,explode:0,goal:0,time:0,manual:false,autoOrbit:false,ignition:-1000}
const sound=new TestStandAudio(),separate=el<HTMLInputElement>('separate')
const views:View[]=['hero','detail','explode'],weathers:Weather[]=['staticfire','chilldown','thermal']
const clamp=T.MathUtils.clamp
let width=1,height=1,liveFps=0,dpr=1,throttle=1,lastIgnition=false,needsShadow=true,lastShadow=-100
let pCompact=false,screenShift=.031,screenLift=0
type Shot={yaw:number;pitch:number;span:number;target:T.Vector3}
const shot:Shot={yaw:.26,pitch:.16,span:7.61,target:new T.Vector3(0,-.55,0)}
const goal:Shot={...shot,target:shot.target.clone()}
let customPose=false
const easeCubic=(s:number)=>s*s*(3-2*s)
function setShot(immediate:boolean){
  customPose=false
  const detail=state.view==='detail',cad=state.view==='explode'
  goal.yaw=detail?.205:cad?.265:.345;goal.pitch=detail?.32:cad?.205:.175
  goal.span=detail?3.64:cad?7.45:7.74
  goal.target.set(0,detail?1.13:cad?.22:-.54,detail?.015:0)
  if(pCompact){
    goal.span=detail?Math.max(4.9,4.05*height/width):cad?Math.max(7.2,8.8*height/width):Math.max(8.3,4.85*height/width)
    goal.target.y+=cad?0:.32
  }
  if(immediate){shot.yaw=goal.yaw;shot.pitch=goal.pitch;shot.span=goal.span;shot.target.copy(goal.target)}
}
function aimCamera(){
  const ratio=width/Math.max(height,1),halfH=shot.span/2,halfW=halfH*ratio
  camera.left=-halfW*(1+2*screenShift);camera.right=halfW*(1-2*screenShift)
  camera.top=halfH*(1-2*screenLift);camera.bottom=-halfH*(1+2*screenLift)
  if(!customPose){
    camera.position.set(Math.sin(shot.yaw)*Math.cos(shot.pitch),Math.sin(shot.pitch),Math.cos(shot.yaw)*Math.cos(shot.pitch)).multiplyScalar(15).add(shot.target)
    camera.up.set(0,1,0);camera.lookAt(shot.target)
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function size(){
  width=stage.clientWidth;height=stage.clientHeight;pCompact=width<=640
  dpr=Math.min(window.devicePixelRatio||1,1.7);renderer.setPixelRatio(dpr);renderer.setSize(width,height,false)
  screenShift=state.view==='explode'?0:pCompact?.075:width<=850?.105:.033
  screenLift=pCompact&&state.view!=='explode'?-.015:0
  setShot(true);aimCamera();needsShadow=true
}
function theme(){
  const w=state.weather,cold=w==='chilldown',thermal=w==='thermal'
  scene.environmentIntensity=cold?1.14:thermal?.70:.98
  key.color.setHex(cold?0xdaeeff:thermal?0xffc591:0xffedcf);key.intensity=cold?2.4:thermal?1.62:2.30
  fill.color.setHex(cold?0xb8dfff:thermal?0xe1a083:0xc7dbed);fill.intensity=thermal?.67:.94
  rim.color.setHex(cold?0xd6efff:thermal?0xffb363:0xb5d9ff)
  ambient.color.setHex(thermal?0xd9b3a7:0xdceaff)
  floor.uniforms.uCold.value=cold?1:0;floor.uniforms.uWarm.value=thermal?1:0
  heat.thermal.value=thermal?1:0
  flare.color.setHex(thermal?0xff702f:0x7578ff)
  m.ice.roughness=cold?.78:.50;m.blueTag.emissiveIntensity=cold?1.55:1
}
function updateInterface(){
  document.body.dataset.view=state.view;document.body.dataset.weather=state.weather
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===state.weather)))
  document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cam===state.view)))
  el('audioBtn').setAttribute('aria-pressed',String(sound.enabled))
  setNotes(state.weather,state.view)
  const viewIdx=views.indexOf(state.view)
  el('plateTitle').innerHTML='图版 0'+(viewIdx+1)+' <i>/</i> '+['发动机全景','涡轮泵与燃烧室特写','全流量工程拆解'][viewIdx]
}
const svgns='http://www.w3.org/2000/svg'
function createTag(tag:string,attrs:Record<string,string>){
  const n=document.createElementNS(svgns,tag);for(const [k,val] of Object.entries(attrs))n.setAttribute(k,val);return n
}
const leaderSvg=document.getElementById('leaders')!,worldPt=new T.Vector3()
function makeCallout(a:Anchor,i:number){
  const card=document.createElement('div');card.className='callout';card.style.setProperty('--tint',a.color)
  card.innerHTML='<span class="idx">'+String(i+1).padStart(2,'0')+'</span><div><strong>'+a.label+'</strong><small>'+a.english+'</small></div>'
  el('callouts').append(card)
  const path=createTag('path',{fill:'none',stroke:a.color,'stroke-width':'.95','stroke-opacity':'.77'})
  const center=createTag('circle',{r:'2',fill:a.color}),circle=createTag('circle',{r:'4.5',fill:'none',stroke:a.color,'stroke-width':'.85'})
  leaderSvg.append(path,circle,center)
  return {a,card,path,circle,center}
}
const annotations=engine.anchors.map(makeCallout)
const circuitTitles=[['LOX','富氧预燃室','#97c5d8'],['CH₄','富燃预燃室','#8dc7b0']]
const pins=circuitTitles.map(([code,label,tint])=>{
  const layer=createTag('g',{}),stroke=createTag('path',{stroke:tint,'stroke-opacity':'.58','stroke-width':'.8',fill:'none'})
  const pin=createTag('circle',{r:'2.4',stroke:tint,'stroke-width':'1.1',fill:'#253134'})
  const title=createTag('text',{fill:tint,'font-size':'10','font-family':'Menlo, PingFang SC, sans-serif','letter-spacing':'.65'})
  const id=createTag('tspan',{'font-weight':'600'});id.textContent=code
  const descr=createTag('tspan',{dx:'7',fill:'#afbbb5'});descr.textContent=label;title.append(id,descr)
  layer.append(stroke,pin,title);el('pathLabels').append(layer)
  return {layer,stroke,pin,title}
})
function layoutBranchLabels(){
  if(state.view!=='hero'||width<=1100)return
  pins.forEach(({layer,stroke,pin,title},i)=>{
    const side=i?1:-1
    engine.burners[i].localToWorld(worldPt.set(side*.15,.13,.055));worldPt.project(camera)
    const x=(worldPt.x+1)*.5*width,y=(1-worldPt.y)*.5*height
    const outer=x+side*(i?221:223),near=x+side*29,ly=y-(i?25:18)
    const visible=outer>width*.245&&outer<width*.805&&ly>38&&ly<height-90
    layer.setAttribute('visibility',visible?'visible':'hidden')
    stroke.setAttribute('d','M'+x+' '+y+'H'+(x+side*11)+'L'+near+' '+ly+'H'+outer)
    pin.setAttribute('cx',String(x));pin.setAttribute('cy',String(y))
    title.setAttribute('x',String(i?outer-2:outer+2));title.setAttribute('y',String(ly-6))
    title.setAttribute('text-anchor',i?'end':'start')
  })
}
let lastTraceTick=NaN,lastTraceClimate=''
function drawTrace(t:number,p:number){
  const tick=Math.floor(t*16)
  if(tick===lastTraceTick&&state.weather===lastTraceClimate)return
  lastTraceTick=tick;lastTraceClimate=state.weather
  let d='',last=13
  for(let i=0;i<=104;i++){
    const time=tick/16-2.6+i*.025
    const oscillation=.47*Math.sin(29*time)+.24*Math.sin(49*time+.6)+.17*Math.sin(67*time)+.08*Math.sin(18*time)
    last=13-9*p*oscillation*(.71+.27*Math.sin(time*2.13))
    d+=(i?'L':'M')+(i*2.5).toFixed(1)+' '+last.toFixed(2)
  }
  el('tracePath').setAttribute('d',d);el('traceTip').setAttribute('cx','258.3');el('traceTip').setAttribute('cy',String(last))
}
function layoutCards(){
  if(state.view!=='explode')return
  const screenTop=stage.getBoundingClientRect().top,margin=pCompact?8:width*.042
  const yFirst=Math.max(pCompact?92:109,height*.205),yLast=height-Math.max(70,height*.16)
  const leftRows=[0,.236,.515,.835],rightRows=[0,.287,.535,1]
  for(const [i,{a,card,path,center,circle}] of annotations.entries()){
    const left=i<4,j=i%4,y=yFirst+(yLast-yFirst)*(pCompact?j/3:(left?leftRows:rightRows)[j])
    card.style.top=y+'px';card.style.left=left?margin+'px':'auto';card.style.right=left?'auto':margin+'px'
    const b=card.getBoundingClientRect(),sx=left?b.right:b.left,sy=b.top+b.height/2-screenTop
    a.target.localToWorld(worldPt.set(...a.point));worldPt.project(camera)
    const x=(worldPt.x+1)*.5*width,py=(1-worldPt.y)*.5*height,sign=left?1:-1
    const span=Math.abs(x-sx),lane=Math.min(span*.53,width*(.068+.016*j))
    const mid=sx+lane*sign,kink=mid+Math.min(span*.28,Math.abs(py-sy)*.88)*sign
    let route='M'+sx+' '+sy+'H'+mid+'L'+kink+' '+py+'H'+x
    if(i===6&&!pCompact){
      // Approach the injector from beneath the outboard pump.
      const landing=py+height*.070,near=x+Math.min(55,span*.18)
      route='M'+sx+' '+sy+'H'+mid+'L'+(mid-Math.abs(sy-landing))+' '+landing+'H'+near+'L'+x+' '+py
    }
    path.setAttribute('d',route)
    for(const c of [center,circle]){c.setAttribute('cx',String(x));c.setAttribute('cy',String(py))}
  }
}
function overlap(a:DOMRect,b:DOMRect){return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}
function getCalloutMetrics(){
  if(state.view!=='explode')return {calloutCount:0,calloutOverlaps:0,calloutOutOfBounds:0,calloutHudOverlaps:0}
  const bound=stage.getBoundingClientRect(),cards=annotations.map(c=>c.card.getBoundingClientRect())
  const hud=Array.from(document.querySelectorAll('.mast,.controls,.footnote,.cad-heading,.separation,.axis-stamp,.specimen-label')).map(e=>e.getBoundingClientRect()).filter(b=>b.width&&b.height)
  let overlaps=0,out=0,hudOverlaps=0
  cards.forEach((b,i)=>{if(b.left<bound.left||b.top<bound.top||b.bottom>bound.bottom||b.right>bound.right)out++
    overlaps+=cards.slice(0,i).filter(v=>overlap(v,b)).length;hudOverlaps+=hud.filter(h=>overlap(h,b)).length})
  return {calloutCount:cards.length,calloutOverlaps:overlaps,calloutOutOfBounds:out,calloutHudOverlaps:hudOverlaps}
}
let lastTelemetry='',lastPercent=-1
function telemetry(p:number,ign:boolean){
  const cold=state.weather==='chilldown',vals=cold?['0','0','2,400','0']:[String(Math.round(300*p)),String(Math.round(230*p)),Math.round(36000*p).toLocaleString('en-US'),String(Math.round(100*p))]
  const key=vals.join('|')
  if(key!==lastTelemetry){
    for(const [i,id] of ['pval','tval','rval','vval'].entries())el(id).textContent=vals[i]
    lastTelemetry=key
  }
  if(ign!==lastIgnition){
    el('ignition').querySelector('span')!.textContent=ign?'点火摆动中':'满推力点火与摆动'
    if(ign){el('runStatus').textContent='推力矢量摆动';el('runCode').textContent='TVC SWEEP'}
    else setNotes(state.weather,state.view)
    lastIgnition=ign
  }
}
function render(){
  const t=state.time,ex=state.explode,age=t-state.ignition
  const ign=age>=0&&age<5.9&&state.weather!=='chilldown'&&state.view!=='explode'
  throttle=state.weather==='chilldown'?0:ign?(.18+.82*easeCubic(clamp(age/1.47,0,1))):1
  const sweep=ign?Math.sin(age*2.08)*Math.sin(Math.PI*age/5.9)*.079:0
  engine.update(t,ex,sweep,throttle)
  stand.stand.visible=state.view!=='explode'||ex<.24
  guides.visible=state.view==='explode'&&ex>.025
  updatePlume(t,state.weather,throttle,ex,camera);updateFlow(t,state.weather);updateVents(t,state.weather,ex);updateSparks(t,state.weather,ex)
  backdrop(state.weather,state.view==='explode',width,height)
  heat.time.value=t;heat.power.value=throttle
  firelight.intensity=throttle*(.73+.07*Math.sin(t*4.1))
  flare.intensity=state.weather==='chilldown'||ex>.12?0:(3.15+Math.sin(t*5.4)*.14)*throttle
  floor.uniforms.uFire.value=state.weather==='chilldown'||ex>.12?0:throttle
  floor.visible=state.view!=='explode'
  if(needsShadow||state.manual&&t!==lastShadow||ign&&Math.abs(t-lastShadow)>.16){renderer.shadowMap.needsUpdate=true;needsShadow=false;lastShadow=t}
  renderer.render(scene,camera)
  telemetry(throttle,ign)
  const percent=Math.round(ex*100)
  if(percent!==lastPercent){separate.value=String(percent);el('sepValue').textContent=percent+'%';lastPercent=percent}
  layoutCards();layoutBranchLabels();drawTrace(t,throttle)
}
function advance(dt:number,immediateCamera=false){
  state.time+=dt
  if(state.explode!==state.goal){
    const left=state.goal-state.explode;state.explode+=Math.sign(left)*Math.min(Math.abs(left),dt*1.1);needsShadow=true
  }
  if(state.autoOrbit&&!customPose)goal.yaw+=dt*.12
  const k=immediateCamera?1:1-Math.exp(-dt*7)
  shot.yaw=T.MathUtils.lerp(shot.yaw,goal.yaw,k);shot.pitch=T.MathUtils.lerp(shot.pitch,goal.pitch,k)
  shot.span=T.MathUtils.lerp(shot.span,goal.span,k);shot.target.lerp(goal.target,k)
  aimCamera();render()
}
function setState(opts:Opts,fromUser=false){
  state.manual=!fromUser
  if(typeof opts.time==='number'&&Number.isFinite(opts.time))state.time=opts.time
  if(typeof opts.autoOrbit==='boolean')state.autoOrbit=opts.autoOrbit
  const suppliedView=opts.view&&views.includes(opts.view)?opts.view:undefined
  const oldView=state.view
  if(suppliedView)state.view=suppliedView
  else if(opts.exploded===true||typeof opts.explodeProgress==='number'&&opts.explodeProgress>0)state.view='explode'
  else if(opts.exploded===false&&state.view==='explode')state.view='hero'
  if(opts.weather&&weathers.includes(opts.weather)){state.weather=opts.weather;if(state.weather==='chilldown')state.ignition=-1000}
  if(suppliedView||opts.exploded!==undefined||opts.explodeProgress!==undefined){
    state.goal=opts.explodeProgress!==undefined&&Number.isFinite(opts.explodeProgress)?clamp(opts.explodeProgress,0,1):opts.exploded===true?1:opts.exploded===false?0:state.view==='explode'?1:0
    if(!fromUser)state.explode=state.goal
  }
  if(opts.ignite===true){
    state.ignition=state.time;state.weather='staticfire';if(state.view==='explode')state.view='hero';state.explode=state.goal=0
  }else if(opts.ignite===false||state.view==='explode')state.ignition=-1000
  if(suppliedView||oldView!==state.view){screenShift=state.view==='explode'?0:pCompact?.075:width<=850?.105:.033;setShot(!fromUser)}
  needsShadow=true;theme();updateInterface();aimCamera();render();sound.update(state.weather,throttle)
}
function metrics(){
  return {fps:Number(liveFps.toFixed(1)),triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,
    weather:state.weather,view:state.view,exploded:state.explode>0,explodeProgress:state.explode,
    ...getCalloutMetrics(),assemblies:assemblyCount,shockCells:state.weather==='chilldown'||state.explode>.12?0:6,
    time:Number(state.time.toFixed(5)),gimbalDegrees:Number(T.MathUtils.radToDeg(engine.pivot.rotation.z).toFixed(3)),throttle:Number((100*throttle).toFixed(1)),sound:sound.enabled}
}
declare global {interface Window{
  __setDioramaState:(o:Opts)=>void;__advanceSimulation:(dt:number)=>void;__setCameraPose:(pos:P,target:P)=>void
  __getDioramaMetrics:typeof metrics;__measureDioramaAudio:typeof meterAudio
}}
window.__setDioramaState=(o)=>setState(o)
window.__advanceSimulation=(dt)=>{state.manual=true;advance(Number.isFinite(dt)?Math.max(0,dt):0)}
window.__setCameraPose=(pos,target)=>{
  if(![...pos,...target].every(Number.isFinite)||v(pos).distanceTo(v(target))<.001)return
  state.manual=true;customPose=true;camera.position.set(...pos);camera.lookAt(v(target))
  shot.target.set(...target);goal.target.copy(shot.target);const sphere=new T.Spherical().setFromVector3(v(pos).sub(v(target)))
  goal.yaw=shot.yaw=sphere.theta;goal.pitch=shot.pitch=Math.PI/2-sphere.phi;aimCamera();render()
}
window.__getDioramaMetrics=metrics;window.__measureDioramaAudio=meterAudio

const ui=(opts:Opts)=>setState(opts,true)
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.onclick=()=>ui({weather:b.dataset.mode as Weather}))
document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach(b=>b.onclick=()=>ui({view:b.dataset.cam as View}))
el('ignition').onclick=()=>ui({ignite:true})
el('audioBtn').onclick=async()=>{await sound.toggle(state.weather,throttle);el('audioBtn').setAttribute('aria-pressed',String(sound.enabled))}
separate.oninput=()=>{state.manual=false;state.goal=state.explode=Number(separate.value)/100;needsShadow=true;render()}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
  const k=e.key.toLowerCase()
  if(k==='1'||k==='2'||k==='4'){e.preventDefault();ui({view:views[k==='1'?0:k==='2'?1:2]})}
  else if(k==='3'){e.preventDefault();ui({weather:weathers[(weathers.indexOf(state.weather)+1)%3]})}
  else if(k==='m'){e.preventDefault();el('audioBtn').click()}
  else if(k===' '&&!(e.target instanceof HTMLInputElement)){e.preventDefault();ui({ignite:true})}
})
let pointer:number|null=null,px=0,py=0
canvas.addEventListener('pointerdown',e=>{pointer=e.pointerId;px=e.clientX;py=e.clientY;canvas.setPointerCapture(e.pointerId);state.manual=false;state.autoOrbit=false;customPose=false})
canvas.addEventListener('pointermove',e=>{
  if(pointer!==e.pointerId)return
  goal.yaw-=(e.clientX-px)*.006;goal.pitch=clamp(goal.pitch+(e.clientY-py)*.004,-.48,1.08)
  px=e.clientX;py=e.clientY
})
canvas.addEventListener('pointerup',()=>{pointer=null});canvas.addEventListener('pointercancel',()=>{pointer=null})
canvas.addEventListener('wheel',e=>{e.preventDefault();state.manual=false;goal.span=clamp(goal.span*Math.exp(clamp(e.deltaY,-210,210)*.0015),1.85,16)}, {passive:false})
const resizeObserver=new ResizeObserver(()=>{size();render()});resizeObserver.observe(stage)
size();theme();updateInterface();render()
let lastFrame=0,fpsStart=0,frames=0,lastAudio=0
function tick(now:number){
  const dt=lastFrame?(now-lastFrame)*.001:0;lastFrame=now
  if(!state.manual){
    advance(Math.min(.075,dt))
    if(!fpsStart)fpsStart=now
    else if(++frames>=24){liveFps=frames*1000/Math.max(1,now-fpsStart);fpsStart=now;frames=0}
    if(now-lastAudio>120){if(sound.enabled)sound.update(state.weather,throttle);lastAudio=now}
  }else {fpsStart=0;frames=0}
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
