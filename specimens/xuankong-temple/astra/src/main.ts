import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { V, clamp, mix } from './model'
import type { DioramaState, View, Weather } from './model'
import { createGorge, beamXs, cliffZ, deckY, frontZ, socketY } from './geology'
import { createTemple } from './temple'
import { createLandscape, createPines } from './landscape'
import { GorgeAudio } from './audio'
import './style.css'

const $=<E extends Element=HTMLElement>(selector:string)=>document.querySelector<E>(selector)!
const all=<E extends Element=HTMLElement>(selector:string)=>[...document.querySelectorAll<E>(selector)]
const icons:Record<string,string>={
  sun:'<circle cx="12" cy="12" r="3.7"/><path d="M12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6m11 11 1.6 1.6M19.1 4.9l-1.6 1.6m-11 11-1.6 1.6"/>',
  snow:'<path d="M12 2v20M3.35 7l17.3 10M3.35 17l17.3-10M9.5 3.8 12 6.2l2.5-2.4M9.5 20.2l2.5-2.4 2.5 2.4M4 10.1l3.25-.86-.86-3.25M17.6 18l-.86-3.25L20 13.9M4 13.9l3.25.86-.86 3.25M17.6 6l-.86 3.25L20 10.1"/>',
  moon:'<path d="M19.6 15.4A8.6 8.6 0 0 1 8.7 4.25a8.7 8.7 0 1 0 10.9 11.15Z"/><path d="m17.7 3 .55 2.05 2.05.55-2.05.55-.55 2.05-.55-2.05-2.05-.55 2.05-.55Z"/>',
  sound:'<path d="M3 10h3.7L11 6v12l-4.3-4H3zM15 9.2c1.65 1.4 1.65 4.2 0 5.6M18.2 6.5c3.5 3.05 3.5 7.95 0 11"/>',
  mountain:'<path d="m2 19 6.9-10 3.8 5.1 3.5-7 6.1 12H2ZM6.7 12.2l2.2 1.6 1.55-2M15 9.3l1.8 1.4.9-.8"/>',
  detail:'<path d="M3 4h6v3H6v10h3v3H3zM8 10h13v3H8zM17 13v7M14 8v-3h5"/>',
  layers:'<path d="m2.8 8.4 9.2-5.2 9.2 5.2-9.2 5.2zM2.8 12.4l9.2 5.2 9.2-5.2M2.8 16.4l9.2 5.2 9.2-5.2"/>',
  flow:'<path d="M2 16h5l3.3-9 3.5 11 3-8H22M18.9 7l3.1 3-3.1 3"/>',
  mouse:'<rect x="5.5" y="2" width="13" height="20" rx="6.5"/><path d="M12 6v4"/>',
  section:'<path d="M3 3h6M3 3v6m18 12h-6m6 0v-6M3 21 21 3"/>',
  compass:'<text x="12" y="4" stroke="none" fill="currentColor" text-anchor="middle" font-family="serif" font-size="6">N</text><path d="m12 6-5 15 5-3.1 5 3.1z"/><path d="M12 6v12l-5 3z" fill="currentColor" stroke="none"/>',
}
for(const i of all('i[data-icon]'))i.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[i.dataset.icon!]+'</svg>'

const canvas=$<HTMLCanvasElement>('#scene')
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8))
renderer.outputColorSpace=T.SRGBColorSpace
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.04
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
let shadowExplode=-1
const scene=new T.Scene()
const specimen=new T.Group();specimen.scale.x=1.105;scene.add(specimen)
scene.fog=new T.FogExp2(0x9d9e92,.0065)
const camera=new T.PerspectiveCamera(33.4,1,.18,350)
const controls=new OrbitControls(camera,canvas)
controls.enablePan=false;controls.enableDamping=false;controls.minDistance=6;controls.maxDistance=95
controls.minPolarAngle=.24;controls.maxPolarAngle=Math.PI*.65;controls.rotateSpeed=.63;controls.zoomSpeed=.82
const ambient=new T.HemisphereLight(0xffead0,0x6c7777,1.22)
const sun=new T.DirectionalLight(0xffdbad,3.3)
sun.position.set(33,27,25);sun.castShadow=true
sun.shadow.mapSize.set(4096,4096);sun.shadow.camera.left=-26;sun.shadow.camera.right=26;sun.shadow.camera.top=26;sun.shadow.camera.bottom=-20
sun.shadow.camera.near=1;sun.shadow.camera.far=110;sun.shadow.normalBias=.023;sun.shadow.bias=-.00017
sun.target.position.set(0,9,0)
const fill=new T.DirectionalLight(0xbbd2ed,.62)
fill.position.set(22,17,-6)
scene.add(sun,sun.target,ambient,fill)
// A local high-dynamic-range sky supplies ceramic and brass reflections.
const envWidth=128,envHeight=64,envData=new Float32Array(envWidth*envHeight*4)
for(let j=0;j<envHeight;j++)for(let i=0;i<envWidth;i++){
  const u=i/envWidth,v=j/envHeight,upper=Math.max(0,(v-.45)*1.8)
  const glow=Math.exp(-((u-.72)**2/.0029+(v-.64)**2/.016))
  const k=(j*envWidth+i)*4
  envData[k]=.14+.32*upper+2.2*glow;envData[k+1]=.15+.39*upper+1.61*glow;envData[k+2]=.15+.53*upper+.89*glow;envData[k+3]=1
}
const env=new T.DataTexture(envData,envWidth,envHeight,T.RGBAFormat,T.FloatType)
env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
const generator=new T.PMREMGenerator(renderer),environment=generator.fromEquirectangular(env)
scene.environment=environment.texture;generator.dispose();env.dispose()
createGorge(specimen)
const temple=createTemple(specimen)
createPines(specimen)
const landscape=createLandscape(scene,specimen,renderer)
const sound=new GorgeAudio()
const state:DioramaState={view:'hero',weather:'dusk',exploded:false,explodeProgress:0,stressFlow:false,time:0,autoOrbit:false}
const weatherName:Record<Weather,string>={dusk:'云海暮光',snow:'绝壁飞雪',night:'山岚夜灯'}
const viewName:Record<View,string>={hero:'全景观测',detail:'飞梁特写',explode:'结构拆解'}
const presets={
  hero:{pos:V(23.6,21.8,62.2),target:V(-.20,9.97,-.45),offset:.063},
  detail:{pos:V(-2.62,5.73,13.72),target:V(6.85,9.36,1.43),offset:.025},
  explode:{pos:V(52.8,26.3,59.1),target:V(0,10.95,2.95),offset:0},
}
let width=0,height=0,manual=false,exactPose=false,drift=0,previousTime=performance.now(),fps=0
let explodeStart=0,explodeElapsed=2,explodeGoal=0
let move:{from:T.Vector3,to:T.Vector3,fromTarget:T.Vector3,toTarget:T.Vector3,passed:number}|null=null
let screenShift=presets.hero.offset
function pose(view:View){
  const p=presets[view],aspect=width/Math.max(height,1),fit=aspect<1.4&&view!=='detail'?1.4/Math.max(aspect,.4):1
  return {pos:p.pos.clone().sub(p.target).multiplyScalar(fit).add(p.target),target:p.target.clone(),offset:aspect<.95?0:p.offset}
}
function offset(){
  camera.setViewOffset(width,height,-width*screenShift,state.view==='explode'&&!exactPose?height*.019:0,width,height)
  camera.updateProjectionMatrix()
}
function cameraView(view:View,snap:boolean){
  exactPose=false
  const p=pose(view);controls.maxDistance=Math.max(95,p.pos.distanceTo(p.target)*1.42);screenShift=p.offset;offset()
  if(snap){move=null;camera.position.copy(p.pos);controls.target.copy(p.target);controls.update()}
  else move={from:camera.position.clone(),to:p.pos,fromTarget:controls.target.clone(),toTarget:p.target,passed:0}
}
function setWeather(weather:Weather){
  state.weather=weather
  const night=weather==='night',snow=weather==='snow'
  scene.environmentIntensity=night?.12:snow?.47:.55
  sun.color.set(night?0x9dbade:snow?0xe7eef9:0xffc487)
  sun.intensity=night?.69:snow?2.05:3.05
  ambient.color.set(night?0x899fbf:snow?0xd6e6f5:0xb6cbe5)
  ambient.groundColor.set(night?0x5b5854:snow?0x9ca5ad:0x74828a)
  ambient.intensity=night?.59:snow?1.45:1.27
  fill.color.set(night?0xa5c8ff:snow?0xcfe1eb:0xc2cddd)
  fill.intensity=night?.44:.62
  renderer.toneMappingExposure=night?.95:snow?1.02:1.08
  ;(scene.fog as T.FogExp2).color.set(night?0x263545:snow?0xa4b3bb:0xa39b87)
  ;(scene.fog as T.FogExp2).density=night?.0085:snow?.0095:.0065
}
function refreshUI(){
  const root=$('#exhibit');root.dataset.view=state.view;root.dataset.weather=state.weather
  for(const button of all('button.weather')){const on=button.dataset.weather===state.weather;button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on))}
  for(const button of all('button.view')){const on=button.dataset.view===state.view;button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on))}
  $('#stress').setAttribute('aria-pressed',String(state.stressFlow))
  $('#live-view').textContent=viewName[state.view];$('#live-climate').textContent=weatherName[state.weather]
  layoutCallouts()
}
function changeView(view:View,snap=false){
  state.view=view;state.exploded=view==='explode'
  explodeStart=state.explodeProgress;explodeGoal=state.exploded?1:0;explodeElapsed=snap?2:0
  if(snap)state.explodeProgress=explodeGoal
  if(state.exploded&&!snap)sound.timberCue()
  cameraView(view,snap)
  refreshUI()
}

const notes=[
  ['01','飞檐筒瓦','曲面瓦垄 · 屋面自重',V(-11.4,17.75,1.65),'roofTop'],
  ['02','斗拱承托','层层出挑 · 分散檐荷',V(-12.5,13.32,2.42),'bodyMiddle'],
  ['03','凌空栈道','纵向连廊 · 木板铺面',V(-.65,8.85,4.03),'body'],
  ['04','辅助立木','细柱抵托 · 轴向受压',V(-7.7,4.25,frontZ(-7.7)-.65),'prop'],
  ['05','三教殿木架','梁柱榫接 · 构架传力',V(9.6,17.0,2.65),'bodyTop'],
  ['06','凿壁梁孔','石壁内凿 · 固定梁根',V(13.2,socketY(13.2),cliffZ(13.2,socketY(13.2))),'rock'],
  ['07','铁杉悬臂梁','半插飞梁 · 承弯抗剪',V(11,socketY(11),1.1),'beam'],
  ['08','纵向承枋','横梁连结 · 承托楼面',V(5.55,9.22,frontZ(5.55)),'body'],
] as const
const ns='http://www.w3.org/2000/svg'
const annotations=notes.map(([id,title,copy,point,part],i)=>{
  const card=document.createElement('div');card.className='callout';card.innerHTML='<div class="c-title"><span class="c-id">'+id+'</span>'+title+'</div><p>'+copy+'</p>';$('#callouts').append(card)
  const path=document.createElementNS(ns,'polyline'),dot=document.createElementNS(ns,'circle')
  path.setAttribute('fill','none');path.setAttribute('stroke','#d3b57b');path.setAttribute('stroke-width','1');path.setAttribute('opacity','.8')
  dot.setAttribute('r','3.3');dot.setAttribute('fill','#f4d59b');dot.setAttribute('stroke','#6a5940');dot.setAttribute('stroke-width','1')
  $('#leaders').append(path,dot)
  return {card,path,dot,point,part,left:i<4,x:0,y:0}
})
function layoutCallouts(){
  if(state.view!=='explode')return
  const gutter=width<700?13:width<950?22:40
  const title=$('.title-block').getBoundingClientRect(),bar=$('.topbar').getBoundingClientRect()
  const top=Math.max(title.bottom,bar.bottom)+Math.min(22,height*.024),bottom=$('.dock').getBoundingClientRect().top-23
  const cardHeight=annotations[0].card.offsetHeight
  for(let i=0;i<annotations.length;i++){
    const a=annotations[i],w=a.card.offsetWidth
    const y=top+(bottom-top-cardHeight)*(i%4)/3
    a.card.style.left=(a.left?gutter:width-gutter-w)+'px';a.card.style.top=y+'px'
    a.x=a.left?gutter+w:width-gutter-w;a.y=y+cardHeight*.5
  }
}
const project=(p:T.Vector3)=>{p.x*=specimen.scale.x;p.project(camera);return {x:(p.x+1)*width/2,y:(1-p.y)*height/2}}
const displacements:Record<string,[number,number]>={roofTop:[7.55,8.55],body:[2.15,8.55],bodyMiddle:[4.19,8.55],bodyTop:[6.23,8.55],beam:[.21,6.32],rock:[0,0],prop:[-.11,1.80]}
function placeLabels(){
  // The 50 m prototype rise is 0.50 m on the physical 1:100 section.
  const scaleMetres=state.view==='detail'?2:10
  const scaleUnits=scaleMetres*(deckY(-10.46)-.115)/50
  const focalPixels=height/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)))
  const barPixels=scaleUnits*focalPixels/Math.max(.18,camera.position.distanceTo(controls.target))
  $('.scale-rule').style.width=barPixels.toFixed(1)+'px'
  $('#scale-legend').textContent=scaleMetres+' m'

  const exploded=state.view==='explode'
  $('#leaders').style.display=exploded?'block':'none'
  if(exploded){
    annotations.forEach(a=>{
      const [y,z]=displacements[a.part],p=project(a.point.clone().add(V(0,y*state.explodeProgress,z*state.explodeProgress)))
      const bend=a.x+(a.left?1:-1)*Math.min(42,width*.026)
      a.path.setAttribute('points',a.x+','+a.y+' '+bend+','+a.y+' '+p.x.toFixed(1)+','+p.y.toFixed(1))
      a.dot.setAttribute('cx',p.x.toFixed(1));a.dot.setAttribute('cy',p.y.toFixed(1))
    })
  }else if(state.view==='hero'){
    const p=project(V(10.7,19.1,1.9)),label=$('#pavilion-label')
    label.style.left=p.x+'px';label.style.top=(p.y-13)+'px'
    label.style.visibility=p.x>width-155||p.x<30||p.y<90||p.y>height-110?'hidden':'visible'
  }
  $('#compass').style.transform='rotate('+(-controls.getAzimuthalAngle()*180/Math.PI).toFixed(1)+'deg)'
}
const flowMaterial=new T.LineBasicMaterial({color:0xf2b663,transparent:true,opacity:.57,depthWrite:false})
const lineBuffer=new Float32Array(27*10*3),lineGeo=new T.BufferGeometry()
lineGeo.setAttribute('position',new T.BufferAttribute(lineBuffer,3).setUsage(T.DynamicDrawUsage))
const lines=new T.LineSegments(lineGeo,flowMaterial);lines.frustumCulled=false;specimen.add(lines)
const socketWire:number[]=[]
for(const x of beamXs){
  const y=socketY(x),box=[[-.225,-.195],[.225,-.195],[.225,.195],[-.225,.195]]
  for(let j=0;j<4;j++)for(const [a,b] of [box[j],box[(j+1)%4]])socketWire.push(x+a,y+b,cliffZ(x+a,y+b)+.048)
}
const wireG=new T.BufferGeometry()
wireG.setAttribute('position',new T.Float32BufferAttribute(socketWire,3))
const sockets=new T.LineSegments(wireG,new T.LineBasicMaterial({color:0xffc47c,transparent:true,opacity:.88}))
specimen.add(sockets)
const pulseGeo=new T.BufferGeometry(),pulseBuffer=new Float32Array(27*3)
pulseGeo.setAttribute('position',new T.BufferAttribute(pulseBuffer,3).setUsage(T.DynamicDrawUsage))
const pulses=new T.Points(pulseGeo,new T.ShaderMaterial({
  depthWrite:false,depthTest:false,transparent:true,
  vertexShader:'void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(275./max(1.,-v.z),3.8,9.2);}',
  fragmentShader:'void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.76,.35,1.-smoothstep(.17,.5,r));}'
}))
pulses.frustumCulled=false;specimen.add(pulses)
function drawLoads(){
  const ex=state.explodeProgress
  sockets.visible=ex>.05
  lines.visible=state.stressFlow||ex>.002;pulses.visible=state.stressFlow
  if(!lines.visible)return
  let write=0
  for(let i=0;i<27;i++){
    const x=beamXs[i],y=socketY(x),z=frontZ(x)-.15
    const roofHeight=x<-7?17.9:x>5.2&&x<12.1?19.0:deckY(x)+(Math.abs(x)>3.7?2.4:.62)
    const tier=roofHeight>16?2:0
    const path=[V(x,roofHeight+ex*(3.47+2.04*tier),1.9+ex*8.55),V(x,roofHeight-.65+ex*(2.15+2.04*tier),2.75+ex*8.55),V(x,y+.34+ex*2.15,z+ex*8.55),V(x,y+ex*.21,z+ex*6.32),V(x,y+ex*.21,cliffZ(x,y)-.93+ex*6.32),V(x,y,cliffZ(x,y)-.16)]
    for(let j=0;j<5;j++){for(const p of [path[j],path[j+1]]){p.toArray(lineBuffer,write);write+=3}}
    if(state.stressFlow){
      const lengths=path.slice(1).map((p,j)=>p.distanceTo(path[j])),sum=lengths.reduce((a,c)=>a+c,0)
      let dist=((state.time*.28+i*.027)%1+1)%1*sum
      let j=0;while(j<4&&dist>lengths[j])dist-=lengths[j++]
      path[j].clone().lerp(path[j+1],clamp(dist/Math.max(.0001,lengths[j]),0,1)).toArray(pulseBuffer,i*3)
    }
  }
  lineGeo.attributes.position.needsUpdate=true;pulseGeo.attributes.position.needsUpdate=true
  flowMaterial.depthTest=!state.stressFlow
  flowMaterial.opacity=state.stressFlow?.51:.36*ex
}
function update(dt:number){
  state.time+=dt;drift+=dt*(state.stressFlow?4.1:1)
  if(explodeElapsed<1.42){explodeElapsed=Math.min(1.42,explodeElapsed+dt);const u=explodeElapsed/1.42;state.explodeProgress=mix(explodeStart,explodeGoal,u*u*(3-2*u))}
  if(move){move.passed+=dt;const u=clamp(move.passed/1.18,0,1),v=u*u*(3-2*u);camera.position.lerpVectors(move.from,move.to,v);controls.target.lerpVectors(move.fromTarget,move.toTarget,v);if(u===1)move=null}
  if(state.autoOrbit&&!move){const delta=camera.position.clone().sub(controls.target);delta.applyAxisAngle(V(0,1,0),dt*.047);camera.position.copy(controls.target).add(delta)}
  if(exactPose)camera.lookAt(controls.target)
  else controls.update()
}
function render(){
  if(shadowExplode!==state.explodeProgress){renderer.shadowMap.needsUpdate=true;shadowExplode=state.explodeProgress}
  temple.update(state.explodeProgress,state.time,state.weather==='night',state.weather==='snow')
  landscape.update(state.weather,state.time,drift,controls.getAzimuthalAngle(),width/height)
  drawLoads();camera.updateMatrixWorld();renderer.render(scene,camera);placeLabels()
}
function resize(){
  width=window.innerWidth;height=window.innerHeight;renderer.setSize(width,height,false);camera.aspect=width/height;offset()
  cameraView(state.view,true);layoutCallouts();render()
}
function resume(){delete $('#exhibit').dataset.deterministic;manual=false;previousTime=performance.now()}
function chooseView(view:View){resume();changeView(view)}
function chooseWeather(w:Weather){resume();setWeather(w);refreshUI();render()}
function toggleLoads(){resume();state.stressFlow=!state.stressFlow;refreshUI();render()}
async function toggleAudio(){const on=await sound.toggle();$('#audio').setAttribute('aria-pressed',String(on))}
all('button.view').forEach(btn=>btn.addEventListener('click',()=>chooseView(btn.dataset.view as View)))
all('button.weather').forEach(btn=>btn.addEventListener('click',()=>chooseWeather(btn.dataset.weather as Weather)))
$('#stress').addEventListener('click',toggleLoads);$('#audio').addEventListener('click',toggleAudio)
window.addEventListener('keydown',event=>{
  if(event.altKey||event.metaKey||event.ctrlKey||event.repeat)return
  switch(event.code){
    case 'Digit1':chooseView('hero');break
    case 'Digit2':chooseView('detail');break
    case 'Digit3':{const ws:Weather[]=['dusk','snow','night'];chooseWeather(ws[(ws.indexOf(state.weather)+1)%3]);break}
    case 'Digit4':chooseView('explode');break
    case 'Space':event.preventDefault();toggleLoads();break
    case 'KeyM':void toggleAudio();break
  }
})
controls.addEventListener('start',()=>{resume();move=null;exactPose=false;state.autoOrbit=false})
function metrics(){
  let overlaps=0,bounds=0
  const visible=state.view==='explode'?annotations.map(a=>a.card.getBoundingClientRect()):[]
  const intersects=(a:DOMRect,b:DOMRect)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
  const hud=['.topbar','.title-block','.dock','.bottom-meta'].map(s=>$(s).getBoundingClientRect())
  visible.forEach((a,i)=>{
    if(a.left<0||a.top<0||a.right>width+.01||a.bottom>height+.01)bounds++
    visible.slice(i+1).forEach(b=>{if(intersects(a,b))overlaps++})
    hud.forEach(b=>{if(intersects(a,b))overlaps++})
  })
  return {fps:Math.round(fps*10)/10,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,weather:state.weather,view:state.view,exploded:state.exploded,explodeProgress:state.explodeProgress,calloutCount:visible.length,calloutOverlaps:overlaps,calloutOutOfBounds:bounds}
}
const validNumber=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)
function setState(opts:Partial<DioramaState>={}){
  $('#exhibit').dataset.deterministic='true'
  manual=true;move=null;explodeElapsed=2
  if(opts.view&&opts.view in presets)changeView(opts.view,true)
  if(opts.weather&&opts.weather in weatherName)setWeather(opts.weather)
  if(typeof opts.exploded==='boolean'){state.exploded=opts.exploded;state.explodeProgress=opts.exploded?1:0}
  if(validNumber(opts.explodeProgress)){state.explodeProgress=clamp(opts.explodeProgress,0,1);state.exploded=state.explodeProgress>0}
  if(typeof opts.stressFlow==='boolean')state.stressFlow=opts.stressFlow
  if(typeof opts.autoOrbit==='boolean')state.autoOrbit=opts.autoOrbit
  if(validNumber(opts.time)){state.time=opts.time;drift=opts.time*(state.stressFlow?4.1:1)}
  refreshUI();update(0);render();return metrics()
}
Object.assign(window,{
  __setDioramaState:setState,
  __advanceSimulation:(dt:number)=>{manual=true;if(validNumber(dt)&&dt>=0)update(dt);render();return metrics()},
  __setCameraPose:(pos:[number,number,number],target:[number,number,number])=>{
    if(pos?.length!==3||target?.length!==3||![...pos,...target].every(validNumber))return
    manual=true;move=null;exactPose=true;state.autoOrbit=false;screenShift=0;offset();camera.position.fromArray(pos);controls.target.fromArray(target);camera.lookAt(controls.target);render()
  },
  __getDioramaMetrics:metrics,
})
window.addEventListener('resize',resize)
setWeather('dusk');resize();refreshUI()
function frame(now:number){
  const dt=Math.max(0,(now-previousTime)/1000);previousTime=now
  if(!manual&&!document.hidden){
    if(dt>0)fps=fps?mix(fps,1/dt,.09):1/dt
    update(Math.min(dt,.1));render()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
