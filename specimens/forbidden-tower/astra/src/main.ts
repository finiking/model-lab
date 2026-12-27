import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {Workshop,type P,lerp,insertion} from './workshop'
import {landscape} from './landscape'
import {roofs} from './roofs'
import {timber} from './frame'
import {atmosphere,horizon,type Climate} from './atmosphere'
import {PalaceAudio} from './audio'
import {icons} from './icons'
import './style.css'

type View='hero'|'detail'|'explode'
type Options={view?:View,weather?:Climate,exploded?:boolean,explodeProgress?:number,animateCycle?:boolean,time?:number,autoOrbit?:boolean}
interface Metrics {fps:number,triangles:number,drawCalls:number,weather:Climate,view:View,exploded:boolean,explodeProgress:number,calloutCount:number,calloutOverlaps:number,calloutOutOfBounds:number}
declare global {interface Window{
  __setDioramaState:(o:Options)=>void
  __advanceSimulation:(dt:number)=>void
  __setCameraPose:(p:P,target:P)=>void
  __getDioramaMetrics:()=>Metrics
}}
const $=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!
for(const el of document.querySelectorAll<HTMLElement>('[data-icon]'))el.innerHTML=icons[el.dataset.icon!]
const scene=new T.Scene(),canvas=$<HTMLCanvasElement>('#scene')
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0x000000,0)
renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.99
renderer.outputColorSpace=T.SRGBColorSpace;renderer.info.autoReset=false
const camera=new T.PerspectiveCamera(25,1,.15,160),orbit=new OrbitControls(camera,canvas)
orbit.enablePan=false;orbit.enableDamping=false;orbit.minDistance=3;orbit.maxDistance=105
orbit.minPolarAngle=.12;orbit.maxPolarAngle=Math.PI*.515;orbit.rotateSpeed=.60;orbit.zoomSpeed=.80
const site=new Workshop(scene),towerGroup=new T.Group()
scene.add(towerGroup);towerGroup.scale.set(1.19,1,1.15);towerGroup.position.set(-.14,0,-.26)
const w=new Workshop(towerGroup)
landscape(site);site.build();timber(w);const summit=roofs(w);w.build()
const modelMillimetresPerUnit=(27500/80)/(summit+.105)
const air=atmosphere(scene,renderer,towerGroup),audio=new PalaceAudio()
const climateNames:Record<Climate,[string,string]>={snow:['紫禁飞雪','TWILIGHT SNOW'],sunset:['暮色金顶','GOLDEN SUNSET'],rain:['宫灯夜雨','LANTERN RAIN']}
const figures:Record<View,[string,string]>={hero:['01','西北角楼 · 角楼全景'],detail:['02','重昂斗拱 · 飞檐特写'],explode:['03','营造法式 · 构件分解']}
let view:View='hero',weather:Climate='snow',time=0,progress=0,cycle=false,autoOrbit=false,manual=false
let shadowProgress=-1
let fps=60,previous=performance.now(),phase=0,pulse=0,needsRedraw=true
let motion:{start:number,from:number,to:number,duration:number}|null=null
const inverseEase=(y:number)=>.5-Math.sin(Math.asin(1-2*clamp(y,0,1))/3)
const ease=(x:number)=>x*x*(3-2*x),clamp=T.MathUtils.clamp
type Pose={pos:T.Vector3,aim:T.Vector3,ox:number,oy:number}
let offsetX=0,offsetY=0,flight:{from:Pose,to:Pose,start:number}|null=null
function setOffset(x:number,y:number){
  offsetX=x;offsetY=y
  camera.setViewOffset(innerWidth,innerHeight,x,y,innerWidth,innerHeight)
}
function applyPose(pose:Pose){
  orbit.target.copy(pose.aim);camera.position.copy(pose.pos);camera.lookAt(pose.aim)
  setOffset(pose.ox,pose.oy);orbit.update();camera.updateMatrixWorld()
}
function preset(v:View):Pose{
  const ww=innerWidth,hh=innerHeight,mobile=ww<=600
  const foot=$('footer').getBoundingClientRect().top
  const top=$('.mast').getBoundingClientRect().bottom+10
  if(v==='detail'){
    const target=new T.Vector3(1.0,6.93,2.24),direction=new T.Vector3(.69,-.058,1).normalize()
    return {aim:target,pos:target.clone().addScaledVector(direction,mobile?12.5:14.6),ox:mobile?0:-ww*.215,oy:mobile?-hh*.027:hh*.013}
  }
  const expl=v==='explode',center=expl?10.55:4.0
  const aim=new T.Vector3(0,center,0),dir=new T.Vector3(expl?.52:.71,expl?.19:.29,1).normalize()
  const left=mobile?10:expl?ww*.20:Math.min(ww*.236,358)
  const right=mobile?ww-10:expl?ww*.80:ww-26
  const upper=mobile?(expl?105:193):top+(expl?8:5)
  const lower=foot-(mobile?31:11)
  const bounds:P[]=[[0,summit+(expl?13.85:0),0]]
  for(const x of [-10.2,10.2])for(const z of [-7.55,7.55])bounds.push([x,-1.05,z],[x,-.15,z])
  for(const x of [-3.2,3.2])for(const z of [-3.2,3.2])bounds.push([x,8.8+(expl?11.42:0),z])
  const test=new T.PerspectiveCamera(camera.fov,ww/hh,.15,170)
  function box(d:number){
    test.position.copy(aim).addScaledVector(dir,d);test.lookAt(aim);test.updateMatrixWorld()
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
    for(const p of bounds){
      const pt=new T.Vector3(...p).project(test),x=(pt.x+1)*ww*.5,y=(1-pt.y)*hh*.5
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
    }return {l,r,t,b}
  }
  let lo=13,hi=125
  for(let i=0;i<24;i++){
    const mid=(lo+hi)/2,b=box(mid)
    if(b.r-b.l>right-left||b.b-b.t>lower-upper)lo=mid;else hi=mid
  }
  const b=box(hi)
  return {pos:aim.clone().addScaledVector(dir,hi),aim,ox:(b.l+b.r-left-right)/2,oy:(b.t+b.b-upper-lower)/2}
}
function frame(v:View,smooth:boolean){
  const to=preset(v)
  if(smooth)flight={from:{aim:orbit.target.clone(),pos:camera.position.clone(),ox:offsetX,oy:offsetY},to,start:time}
  else{flight=null;applyPose(to)}
}
const labels=[
  {n:'01',cn:'鎏金宝顶',en:'GILDED FINIAL',base:[0,11.66,0],delta:[0,13.85,0]},
  {n:'03',cn:'角梁椽架',en:'HIP RAFTERS',base:[-2.7,8.5,2.8],delta:[-.68,10.07,.71]},
  {n:'05',cn:'重昂斗拱',en:'BRACKET SETS',base:[-3.78,5.48,1.1],delta:[-.6,3.0,.16]},
  {n:'07',cn:'朱漆檐柱',en:'LACQUERED COLUMNS',base:[-1.22,4.38,3.82],delta:[-.24,1.1,.76]},
  {n:'02',cn:'十字歇山顶',en:'CROSS-RIDGED ROOF',base:[2.65,8.72,2.32],delta:[.43,11.42,.31]},
  {n:'04',cn:'九梁抬架',en:'TIERED TIE BEAMS',base:[1.4,6.45,1.36],delta:[.3,3.65,0]},
  {n:'06',cn:'菱花隔扇',en:'LATTICE SCREENS',base:[1.1,4.35,3.8],delta:[.0,1.80,2.32]},
  {n:'08',cn:'汉白玉须弥座',en:'MARBLE PEDESTAL',base:[6.54,3.0,4.54],delta:[0,.43,0]}
]
const descriptions=['覆护十字脊交汇处','斜承屋面，传力至檩','层层出挑，承托深檐','承接梁枋，传力至柱础','四面显山，正脊相交','逐层抬高，缩短檩跨','格心透光，榫接边框','叠涩束腰，承托柱网']
const cardParent=$('#callouts'),lines=document.getElementById('leaders')!
const cards=labels.map((d,i)=>{
  const card=document.createElement('div');card.className='callout'
  card.innerHTML=`<span class="num">${d.n}</span><strong>${d.cn}</strong><small>${d.en}</small><span class="annotation">${descriptions[i]}</span>`;cardParent.append(card)
  const ns='http://www.w3.org/2000/svg',line=document.createElementNS(ns,'path'),dot=document.createElementNS(ns,'circle')
  line.setAttribute('stroke','#d3b27b');line.setAttribute('stroke-opacity','.74');line.setAttribute('stroke-width','.85');line.setAttribute('fill','none')
  dot.setAttribute('r','2.3');dot.setAttribute('fill','#ecd2a3');lines.append(line,dot)
  return {card,line,dot,i}
})
function layoutCards(){
  if(view!=='explode')return
  const mobile=innerWidth<=600,margin=parseFloat(getComputedStyle($('.mast')).left)
  const maxY=$('.stage-bottom').getBoundingClientRect().top-10
  const minY=$('.catalog').getBoundingClientRect().bottom+(mobile?11:22)
  cards.forEach(({card,line,dot,i})=>{
    const side=i>=4?-1:1,j=i%4
    const cw=card.offsetWidth,ch=card.offsetHeight
    const y=minY+j*(maxY-minY-ch)/3,x=side===1?margin:innerWidth-margin-cw
    card.style.transform=`translate(${x}px,${y}px)`
    const data=labels[i],p=new T.Vector3(...data.base as P).addScaledVector(new T.Vector3(...data.delta as P),insertion(progress,data.delta[1]))
    if(data.n!=='08')p.applyMatrix4(towerGroup.matrixWorld)
    p.project(camera)
    const px=(p.x*.5+.5)*innerWidth,py=(-p.y*.5+.5)*innerHeight
    const a=x+(side===1?cw:0),b=y+ch*.5,elbow=a+side*(mobile?7:26)
    line.setAttribute('d',`M${a} ${b}H${elbow}L${px} ${py}`);dot.setAttribute('cx',String(px));dot.setAttribute('cy',String(py))
  })
}
const guideVertices:number[]=[]
for(const [x,z] of [[-2.45,-2.45],[2.45,2.45],[-2.45,2.45],[2.45,-2.45],[0,0]]){
  guideVertices.push(x,3.28,z,x,x===0?25.6:21.1,z)
}
const guideGeometry=new T.BufferGeometry();guideGeometry.setAttribute('position',new T.Float32BufferAttribute(guideVertices,3))
const guideMat=new T.LineDashedMaterial({color:'#e0b76e',transparent:true,opacity:0,dashSize:.16,gapSize:.16,depthWrite:false})
const guideDots=new T.Points(guideGeometry,new T.PointsMaterial({color:'#e4c18c',size:.072,transparent:true,opacity:.85}));towerGroup.add(guideDots)
const guides=new T.LineSegments(guideGeometry,guideMat);guides.computeLineDistances();towerGroup.add(guides)
function pressed(selector:string,name:string,active:string){for(const b of document.querySelectorAll<HTMLElement>(selector))b.setAttribute('aria-pressed',String(b.dataset[name]===active))}
function weatherUI(c:Climate){
  weather=c;air.climate(c);audio.setClimate(c);horizon($<HTMLCanvasElement>('#horizon'),c)
  pressed('[data-weather]','weather',c);$('#weather-caption').textContent=climateNames[c][0];$('#weather-en').textContent=climateNames[c][1]
}
function viewUI(v:View){
  view=v;document.body.dataset.view=v;pressed('[data-view]:is(button)','view',v)
  $('#view-no').textContent='FIG. '+figures[v][0];$('#current-figure').textContent=figures[v][1]
}
function cycleUI(){
  $('#cycle').setAttribute('aria-pressed',String(cycle))
  $('#cycle strong').textContent=cycle?'暂停组装演示':'榫卯组装演示'
  $('#cycle .play').innerHTML=icons[cycle?'pause':'play']
}
function select(v:View){
  manual=false;cycle=false;cycleUI();viewUI(v);frame(v,true)
  const to=v==='explode'?1:0
  motion={start:time,from:progress,to,duration:2.15}
  if(Math.abs(progress-to)>.01)audio.joint(to===0)
}
function toggleCycle(){
  manual=false;motion=null;cycle=!cycle
  if(cycle){
    if(view!=='explode'){viewUI('explode');frame('explode',true)}
    phase=progress>.5?5.1+3.7*inverseEase(1-progress):.65+3.5*inverseEase(progress);audio.joint(false)
  }
  cycleUI()
}
async function toggleAudio(){
  const isOn=await audio.toggle()
  $('#audio').setAttribute('aria-pressed',String(isOn))
  $('#audio i').innerHTML=icons[isOn?'sound':'silence']
}
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-weather]'))b.addEventListener('click',()=>{manual=false;weatherUI(b.dataset.weather as Climate)})
for(const b of document.querySelectorAll<HTMLButtonElement>('button[data-view]'))b.addEventListener('click',()=>select(b.dataset.view as View))
$('#audio').addEventListener('click',toggleAudio);$('#cycle').addEventListener('click',toggleCycle)
document.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.altKey||e.ctrlKey)return
  switch(e.code){
    case 'Digit1':select('hero');break
    case 'Digit2':select('detail');break
    case 'Digit4':select('explode');break
    case 'Digit3':manual=false;weatherUI(({snow:'sunset',sunset:'rain',rain:'snow'} as const)[weather]);break
    case 'Space':e.preventDefault();toggleCycle();break
    case 'KeyM':void toggleAudio();break
  }
})
orbit.addEventListener('start',()=>{flight=null;manual=false;autoOrbit=false})
function render(){
  renderer.info.reset()
  site.update(progress,time);w.update(progress,time);air.update(time,pulse,progress,orbit.getAzimuthalAngle());guides.visible=view==='explode'&&progress>.025
  guideDots.visible=guides.visible;guideMat.opacity=progress*.61;$('#pct').textContent=String(Math.round(progress*100))
  camera.updateMatrixWorld();layoutCards()
  const unitAtTarget=innerHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov)/2)*camera.position.distanceTo(orbit.target))
  const pixelsPerMetre=unitAtTarget*1000/(modelMillimetresPerUnit*80)
  const rulerMetres=[.5,1,2,5,10,20].find(n=>n*pixelsPerMetre>=48)||20
  $('.scale-rule').style.width=(rulerMetres*pixelsPerMetre)+'px';$('#scale-length').textContent=rulerMetres+' m'
  document.getElementById('needle')!.style.transform=`rotate(${-orbit.getAzimuthalAngle()}rad)`
  if(Math.abs(progress-shadowProgress)>.003||progress!==shadowProgress&&(progress===0||progress===1)){
    renderer.shadowMap.needsUpdate=true;shadowProgress=progress
  }
  renderer.render(scene,camera);needsRedraw=false
}
function step(dt:number){
  time+=dt;pulse*=Math.exp(-dt*3.7)
  const old=progress
  if(cycle){
    phase=(phase+dt)%10
    progress=phase<.65?0:phase<4.15?ease((phase-.65)/3.5):phase<5.1?1:phase<8.8?1-ease((phase-5.1)/3.7):0
    if(progress===0&&old>.00001){pulse=1;audio.joint(true)}
    if(progress>.02&&old<=.02)audio.joint(false)
  }else if(motion){
    const k=clamp((time-motion.start)/motion.duration,0,1)
    progress=lerp(motion.from,motion.to,ease(k))
    if(k>=1){if(motion.to===0&&old>0){pulse=1;audio.joint(true)}motion=null}
  }
  if(flight){
    const k=ease(clamp((time-flight.start)/1.08,0,1)),a=flight.from,b=flight.to
    applyPose({pos:a.pos.clone().lerp(b.pos,k),aim:a.aim.clone().lerp(b.aim,k),ox:lerp(a.ox,b.ox,k),oy:lerp(a.oy,b.oy,k)})
    if(k>=1)flight=null
  }else if(autoOrbit){
    const off=camera.position.clone().sub(orbit.target).applyAxisAngle(new T.Vector3(0,1,0),dt*.058)
    camera.position.copy(orbit.target).add(off);orbit.update()
  }
  render()
}
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  horizon($<HTMLCanvasElement>('#horizon'),weather);frame(view,false);needsRedraw=true
}
window.addEventListener('resize',resize)
window.__setDioramaState=(o={})=>{
  manual=true;motion=null;flight=null
  if(o.time!==undefined&&Number.isFinite(o.time)){time=o.time;phase=((time%10)+10)%10;pulse=0}
  if(o.weather&&climateNames[o.weather]&&weather!==o.weather)weatherUI(o.weather)
  if(o.view&&figures[o.view]){viewUI(o.view);frame(o.view,false);progress=o.view==='explode'?1:0;cycle=false}
  if(o.exploded!==undefined)progress=o.exploded?1:0
  if(o.explodeProgress!==undefined&&Number.isFinite(o.explodeProgress))progress=clamp(o.explodeProgress,0,1)
  if(o.animateCycle!==undefined){cycle=o.animateCycle;if(cycle&&o.time===undefined)phase=.65+3.5*inverseEase(progress)}
  if(o.autoOrbit!==undefined)autoOrbit=o.autoOrbit
  cycleUI();step(0)
}
window.__advanceSimulation=(dt)=>{if(Number.isFinite(dt)&&dt>=0){manual=true;step(dt)}}
window.__setCameraPose=(pos,target)=>{
  if(![...pos,...target].every(Number.isFinite))return
  manual=true;flight=null;autoOrbit=false;applyPose({pos:new T.Vector3(...pos),aim:new T.Vector3(...target),ox:0,oy:0});render()
}
function overlaps(a:DOMRect,b:DOMRect){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5}
window.__getDioramaMetrics=()=>{
  const rects=view==='explode'?cards.map(c=>c.card.getBoundingClientRect()):[],hud=['.mast','.catalog','footer','.stage-bottom','.mode-label'].map(s=>$(s).getBoundingClientRect())
  let collisions=0;rects.forEach((a,i)=>{collisions+=rects.slice(i+1).filter(b=>overlaps(a,b)).length+hud.filter(b=>overlaps(a,b)).length})
  return {fps:Math.round(fps),triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,weather,view,exploded:progress>=.99999,explodeProgress:progress,calloutCount:rects.length,calloutOverlaps:collisions,calloutOutOfBounds:rects.filter(r=>r.top<0||r.left<0||r.right>innerWidth+.1||r.bottom>innerHeight+.1).length}
}
$('#scale-value').title='模型宝顶高度 '+((summit+.105)*modelMillimetresPerUnit).toFixed(2)+' mm · 原型通高 27.50 m'
$('#parts').textContent=String(w.parts.length+site.parts.length);viewUI('hero');weatherUI('snow');cycleUI();resize();step(0)
function loop(now:number){
  const dt=Math.max(0,(now-previous)/1000);previous=now
  if(dt>0&&!manual)fps=lerp(fps,1/dt,.065)
  if(!manual)step(Math.min(dt,.12));else if(needsRedraw)render()
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
