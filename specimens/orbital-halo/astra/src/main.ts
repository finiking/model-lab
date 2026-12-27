import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {sharedUniforms,sky} from './sky'
import {makeRing} from './ring'
import {makeValley,sites,height} from './valley'
import {makeSpires} from './spires'
import {Ambience,measureAudio} from './audio'
import {clamp,smooth,mix} from './math'
import './style.css'

const $=<E extends HTMLElement=HTMLElement>(q:string)=>document.querySelector<E>(q)!
const cvs=$<HTMLCanvasElement>('#world')
const renderer=new T.WebGLRenderer({canvas:cvs,antialias:false,alpha:false,powerPreference:'high-performance'})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false)
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.info.autoReset=false
const scene=new T.Scene(),cam=new T.PerspectiveCamera(51,innerWidth/innerHeight,.13,6200)
const fog=new T.FogExp2(0x9db9c9,.0063);scene.fog=fog
const ctl=new OrbitControls(cam,cvs);ctl.enableDamping=true;ctl.dampingFactor=.13;ctl.enablePan=false;ctl.rotateSpeed=.40;ctl.zoomSpeed=.70;ctl.maxPolarAngle=Math.PI*.490
const u=sharedUniforms(),skyMesh=sky(u);scene.add(skyMesh)
const ring=makeRing(u);scene.add(ring.group)
const valley=makeValley(u),spires=makeSpires(u)
const local=new T.Group();local.add(valley.group,spires.group);scene.add(local)
const localCoverage={value:1},localMaterials=new Set<T.Material>()
local.traverse(obj=>{if(obj instanceof T.Mesh){for(const mat of Array.isArray(obj.material)?obj.material:[obj.material])localMaterials.add(mat)}})
for(const mat of localMaterials){
  const original=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-terrain-distance'
  mat.onBeforeCompile=(s,r)=>{
    original(s,r);s.uniforms.localCoverage=localCoverage
    s.fragmentShader='uniform float localCoverage;\n'+s.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, `void main(){
      if(localCoverage<.999 && fract(dot(gl_FragCoord.xy,vec2(.75487767,.56984029)))>localCoverage)discard;`)
  }
}
const hemi=new T.HemisphereLight(0xcce4ff,0x423a31,.76);scene.add(hemi)
const sun=new T.DirectionalLight(0xffe6b9,2.38);sun.position.set(-75,45,24);sun.target.position.set(0,2,-20);scene.add(sun,sun.target)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-65,right:65,top:60,bottom:-55,near:1,far:167});sun.shadow.normalBias=.037;sun.shadow.bias=-.00025
const envCanvas=document.createElement('canvas');envCanvas.width=512;envCanvas.height=256
const ec=envCanvas.getContext('2d')!,eg=ec.createLinearGradient(0,0,0,256)
for(const [v,c] of [[0,'#49627e'],[.36,'#b4d5e7'],[.49,'#eeead1'],[.53,'#657885'],[.78,'#394454'],[1,'#1a2024']] as const)eg.addColorStop(v,c)
ec.fillStyle=eg;ec.fillRect(0,0,512,256);ec.fillStyle='#fff8df';ec.fillRect(305,67,82,21);ec.fillStyle='#566775';ec.fillRect(91,40,45,80)
const env=new T.CanvasTexture(envCanvas);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;const pmrem=new T.PMREMGenerator(renderer),envRT=pmrem.fromEquirectangular(env);scene.environment=envRT.texture;pmrem.dispose();env.dispose()
const rt=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:2})
const composer=new EffectComposer(renderer,rt);composer.addPass(new RenderPass(scene,cam))
// Clamp HDR optical energy before the mip-chain so a degenerate subpixel normal
// at a beveled edge cannot propagate a nonfinite value across a bloom level.
const opticalRange=new ShaderPass({uniforms:{tDiffuse:{value:null}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 v;uniform sampler2D tDiffuse;float finiteLight(float x){return x>=0.?min(x,12.):0.;}void main(){vec3 c=texture2D(tDiffuse,v).rgb;c=vec3(finiteLight(c.r),finiteLight(c.g),finiteLight(c.b));float p=max(max(c.r,c.g),c.b);float h=max(p-1.02,0.);float shoulder=min(p,1.02)+1.25*(1.-exp(-h/1.25));gl_FragColor=vec4(c*(shoulder/max(p,.00001)),1.);}'})
composer.addPass(opticalRange)
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.88,.26,1.16);composer.addPass(bloom)
const finish=new ShaderPass({uniforms:{tDiffuse:{value:null},px:{value:new T.Vector2(1/innerWidth,1/innerHeight)},uTime:u.uTime,horizonY:{value:.47},hazeGain:{value:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 px;uniform float uTime,horizonY,hazeGain;
  void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec3 flare=vec3(0.);
    for(int i=1;i<=4;i++){vec2 d=vec2(px.x*float(i*i)*2.9,0.);flare+=max(vec3(0.),texture2D(tDiffuse,vUv+d).rgb-1.35)+max(vec3(0.),texture2D(tDiffuse,vUv-d).rgb-1.35);}
    c+=flare*vec3(.009,.014,.019);
    float h=(vUv.y-horizonY)*9.;c+=hazeGain*exp(-h*h)*vec3(.005,.010,.015);
    float edge=dot((vUv-.5)*vec2(.85,1.),(vUv-.5)*vec2(.85,1.));
    float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
    c*=1.-edge*.34;c+=grain*.0045*sqrt(max(vec3(.001),c));gl_FragColor=vec4(max(c,vec3(0.)),1.);}`})
composer.addPass(finish);composer.addPass(new OutputPass())
const vec=(a:number[])=>new T.Vector3(...a)
const poses={
  hero:{p:[-3,8.7,36],t:[-1.7,11.2,-44],f:52,label:'峡湾全景',full:'星环天穹全景'},
  spire:{p:[22.4,6.2,4.8],t:[15.1,17.2,-9.8],f:60,label:'光塔仰望',full:'先行者光塔仰望'},
  orbital:{p:[716,75,110],t:[186,142,-53],f:52,label:'轨道俯瞰',full:'轨道全景俯瞰'},
  lake:{p:[-3.2,1.12,9.2],t:[1.8,4.8,-44],f:65,label:'冰湖倒影',full:'冰湖倒影视角'}
}
const viewKeys=Object.keys(poses) as (keyof typeof poses)[]
type View=keyof typeof poses
type Mood='day'|'eclipse'|'night'
const moods:Record<Mood,[string,string,string]>={day:['晴昼','星环晴昼','<circle cx="10" cy="10" r="3.4"/><path d="M10 1v2m0 14v2M1 10h2m14 0h2M3.5 3.5l1.7 1.7m9.6 9.6 1.7 1.7M16.5 3.5l-1.7 1.7m-9.6 9.6-1.7 1.7"/>'],eclipse:['日蚀','星环日蚀','<circle cx="10" cy="10" r="6.8"/><path d="M13.9 4.4a6 6 0 0 0 0 11.2"/>'],night:['极夜','极夜星穹','<path d="M16.9 12.5A7.3 7.3 0 0 1 7.5 3a7.35 7.35 0 1 0 9.4 9.5Z"/>']}
let view:View='hero',mood:Mood='day',time=7,cycle=0,cycling=false,paused=false,night=0,eclipse=0,orbital=0,frames=0
const ambience=new Ambience()
const thumbAssets=import.meta.glob('./thumbs/*.jpg',{eager:true,query:'?inline',import:'default'}) as Record<string,string>
for(const [i,v] of viewKeys.entries()){
  const b=document.createElement('button');b.className='view';b.dataset.view=v;b.title=poses[v].full+' ('+(i+1)+')';b.setAttribute('aria-label',b.title)
  b.innerHTML='<span class="vnum">0'+(i+1)+'</span><b>'+poses[v].label+'</b>'
  const img=thumbAssets['./thumbs/'+v+'.jpg'];if(img)b.style.backgroundImage='url("'+img+'")'
  b.onclick=()=>chooseView(v);$('#view-list').append(b)
}
for(const [k,[label,full,ico]] of Object.entries(moods)){
  const b=document.createElement('button');b.className='mood';b.dataset.mood=k;b.title=full;b.setAttribute('aria-label',full);b.innerHTML='<svg viewBox="0 0 20 20">'+ico+'</svg>'+label;b.onclick=()=>chooseMood(k as Mood);$('#mood-list').append(b)
}
function refresh(){
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)))
  document.querySelectorAll<HTMLButtonElement>('[data-mood]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mood===mood)))
  $('#cycle').setAttribute('aria-pressed',String(cycling));$('#cycle-label').textContent=cycling?'结束循环':'日蚀循环'
}
let transition:{p:T.Vector3,t:T.Vector3,f:number,o:number,elapsed:number,duration:number}|null=null
function limits(){ctl.minDistance=view==='orbital'?240:3;ctl.maxDistance=view==='orbital'?1150:125;ctl.maxPolarAngle=view==='orbital'?Math.PI-.05:Math.PI*.65}
function settleControls(){
  const damping=ctl.enableDamping;ctl.enableDamping=false;ctl.update();ctl.enableDamping=damping
}
function chooseView(v:View,instant=false){
  settleControls()
  const old=view;view=v;const s=poses[v];limits()
  if(instant){transition=null;cam.position.copy(vec(s.p));ctl.target.copy(vec(s.t));cam.fov=s.f;cam.updateProjectionMatrix();orbital=v==='orbital'?1:0;ctl.update()}
  else{transition={p:cam.position.clone(),t:ctl.target.clone(),f:cam.fov,o:orbital,elapsed:0,duration:(old==='orbital'||v==='orbital')?1.7:1.1}}
  refresh()
}
function chooseMood(m:Mood,instant=false){mood=m;cycling=false;cycle=0;if(instant){night=m==='night'?1:0;eclipse=m==='eclipse'?1:0}refresh()}
function toggleCycle(){cycling=!cycling;cycle=0;refresh()}
$('#cycle').onclick=toggleCycle
async function sound(){const on=await ambience.toggle();$('#sound span').textContent=on?'Sound on':'Sound off';$('#sound').setAttribute('aria-pressed',String(on));$('#sound').setAttribute('aria-label',on?'关闭环境原声':'开启环境原声')}
$('#sound').onclick=sound
function hide(yes:boolean){$('#atlas').classList.toggle('hidden',yes);$('#hud').inert=yes;if(yes)cvs.focus({preventScroll:true})}
$('#full').onclick=()=>hide(true);$('#restore').onclick=()=>hide(false)
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(e.key>='1'&&e.key<='4'){chooseView(viewKeys[+e.key-1]);return}
  if(e.code==='Space'){e.preventDefault();toggleCycle()}
  if(e.key.toLowerCase()==='m')void sound();if(e.key.toLowerCase()==='h')hide(!$('#atlas').classList.contains('hidden'))
})
ctl.addEventListener('start',()=>{if(transition){transition=null;orbital=view==='orbital'?1:0}})
const tickmarks=Array.from({length:17},()=>{const i=document.createElement('i');i.className='tick';$('#bearing').append(i);return i})
let lastHeading=-1
function compass(){
  const d=ctl.target.clone().sub(cam.position),hd=(Math.atan2(d.x,-d.z)*180/Math.PI+360)%360
  if(Math.abs(hd-lastHeading)<.11)return;lastHeading=hd;$('#degree').textContent=String(Math.round(hd)%360).padStart(3,'0')+'°'
  const cardinal=['N','NE','E','SE','S','SW','W','NW']
  tickmarks.forEach((el,i)=>{const k=Math.floor(hd/5)+i-8,deg=(k*5%360+360)%360;el.style.left=(94+(k*5-hd)*2.64)+'px';const major=deg%15===0;el.className='tick'+(major?' major':'');el.innerHTML=major?'<b>'+(deg%45===0?cardinal[deg/45]:deg)+'</b>':''})
}
const col=new T.Color(),dayFog=new T.Color('#a5c0d1'),nightFog=new T.Color('#283c57'),eclipseFog=new T.Color('#646779')
function step(dt:number,instant=false){
  time+=dt
  if(transition){const tr=transition;tr.elapsed+=dt;const k=clamp(tr.elapsed/tr.duration),e=k*k*(3-2*k),s=poses[view]
    cam.position.lerpVectors(tr.p,vec(s.p),e);ctl.target.lerpVectors(tr.t,vec(s.t),e);cam.fov=mix(tr.f,s.f,e);cam.updateProjectionMatrix();orbital=mix(tr.o,view==='orbital'?1:0,e);cam.lookAt(ctl.target)
    if(k>=1){transition=null;ctl.update()}
  }else ctl.update()
  if(cycling)cycle=(cycle+dt)%22
  const phase=cycling?Math.sin(Math.PI*cycle/22)**2:0
  const en=cycling?smooth(.10,.83,phase):mood==='eclipse'?1:0,nn=cycling?0:mood==='night'?1:0,a=instant?1:1-Math.exp(-dt*3.4)
  night=mix(night,nn,a);eclipse=mix(eclipse,en,a)
  u.uTime.value=time;u.uNight.value=night;u.uEclipse.value=eclipse;u.uOrbit.value=orbital;u.uSweep.value=cycling?phase:eclipse*.91;u.uTransit.value=cycling?Math.cos(Math.PI*cycle/22)*2.4:0
  localCoverage.value=1-smooth(.075,.32,orbital);local.visible=localCoverage.value>0;
  if(!transition&&orbital<.01){
    const floor=Math.max(.47,height(cam.position.x,cam.position.z)+.48)
    if(cam.position.y<floor){cam.position.y=floor;cam.lookAt(ctl.target)}
  }
  sun.intensity=2.48*(1.-night*.94-eclipse*.91);hemi.intensity=.87*(1.-night*.83-eclipse*.64)
  hemi.color.copy(col.setRGB(.66,.82,1)).lerp(new T.Color(.22,.38,.84),night)
  sun.color.setRGB(1,.78,.56).lerp(new T.Color(.42,.59,1.),night)
  fog.color.copy(dayFog).lerp(eclipseFog,eclipse).lerp(nightFog,night);fog.density=local.visible?.0045:0
  scene.environmentIntensity=.81*(1.-.77*night-.62*eclipse);ring.update(time,orbital);spires.update(time,cam)
  const look=ctl.target.clone().sub(cam.position)
  finish.uniforms.horizonY.value=.5-.5*look.y/(Math.max(.001,Math.hypot(look.x,look.z))*Math.tan(cam.fov*Math.PI/360))
  finish.uniforms.hazeGain.value=(1-orbital)*(1-.85*night-.73*eclipse)
  ambience.set(view,night,nearestBeacon());$('#progress').style.width=cycling?(cycle/22*35)+'px':'0';compass()
}
function draw(){renderer.info.reset();if(local.visible)valley.reflect(renderer,scene,cam);composer.render();frames++}
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);composer.setSize(w,h);finish.uniforms.px.value.set(1/w,1/h);cam.aspect=w/h;cam.updateProjectionMatrix()}
addEventListener('resize',resize)
const beaconPositions=sites.map(([x,z,scale])=>new T.Vector3(x,height(x,z)+9*scale,z))
function nearestBeacon(){return Math.min(...beaconPositions.map(p=>p.distanceTo(cam.position)))}
function metrics(){return {view,mood,time,paused,cycling,cycleSeconds:cycle,eclipse,night,orbital,frames,spires:sites.length,trees:valley.trees,ringRadius:225,representedDiameterKm:10000,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,bloomStrength:bloom.strength,bloomThreshold:bloom.threshold,shadowMap:'PCFShadowMap',toneMapping:'ACESFilmic',camera:{position:cam.position.toArray(),target:ctl.target.toArray(),fov:cam.fov},sound:ambience.enabled,hudHidden:$('#atlas').classList.contains('hidden')}}
type State={view?:View|number,mood?:Mood,atmosphere?:Mood,weather?:Mood,time?:number,paused?:boolean,cycling?:boolean,hudHidden?:boolean,cycleSeconds?:number}
function setState(s:State={}){
  if(s.view!==undefined){const v=typeof s.view==='number'?viewKeys[s.view-1]:s.view;if(viewKeys.includes(v))chooseView(v,true)}
  const m=s.mood??s.atmosphere??s.weather;if(m&&m in moods)chooseMood(m,true)
  if(Number.isFinite(s.time))time=s.time!;if(s.paused!==undefined)paused=s.paused
  if(s.cycling!==undefined)cycling=s.cycling;if(Number.isFinite(s.cycleSeconds))cycle=((s.cycleSeconds!%22)+22)%22
  if(s.hudHidden!==undefined)hide(s.hudHidden);refresh();step(0,true);draw();return metrics()
}
function setPose(p:{position?:number[],target?:number[],fov?:number}|number[],target?:number[],fov?:number){
  settleControls();transition=null;const o=Array.isArray(p)?{position:p,target,fov}:p
  if(o.position?.length===3)cam.position.fromArray(o.position);if(o.target?.length===3)ctl.target.fromArray(o.target);if(o.fov)cam.fov=clamp(o.fov,18,105)
  cam.updateProjectionMatrix();ctl.update();step(0);draw();return metrics().camera
}
chooseView('hero',true);step(0,true);resize();draw();$('#loading').remove()
Object.assign(window,{__setDioramaState:setState,__advanceSimulation:(dt:number)=>{if(Number.isFinite(dt)&&dt>=0){step(dt,true);draw()}return metrics()},__setCameraPose:setPose,__getDioramaMetrics:metrics,__measureDioramaAudio:(v:View=view)=>{const p=vec(poses[v].p);return measureAudio(v,Math.min(...beaconPositions.map(b=>b.distanceTo(p))))}})
let then=performance.now()
renderer.setAnimationLoop(now=>{const dt=Math.min(.12,Math.max(0,(now-then)/1000));then=now;if(!paused){step(dt);draw()}})
