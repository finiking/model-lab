import * as T from 'three'
import {ritualLight} from './aura'
import {distantRanges} from './distant'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'
import {V,materials} from './craft'
import {buildPalace} from './palace'
import {armillary,procession,ringCenter,ringRadii} from './celestial'
import {atmosphere,finishingPass} from './atmosphere'
import {PalaceAudio,measureAudio} from './audio'
import './style.css'
const $=<E extends HTMLElement>(s:string)=>document.querySelector<E>(s)!
const canvas=$<HTMLCanvasElement>('#world'),renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
renderer.info.autoReset=false
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.2,680),controls=new OrbitControls(camera,canvas)
controls.enableDamping=true;controls.dampingFactor=.12;controls.enablePan=false;controls.minDistance=5;controls.maxDistance=175
controls.maxPolarAngle=Math.PI*.63;controls.rotateSpeed=.54;controls.zoomSpeed=.7
const key=new T.DirectionalLight(0xffdb9c,3.2),fill=new T.HemisphereLight(0xffead0,0x797064,1.8),rim=new T.DirectionalLight(0xffb46c,2)
key.position.set(-51,48,-24);key.target.position.set(0,5,0);key.castShadow=true;key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-48,right:48,top:51,bottom:-43,near:1,far:160});key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.066;key.shadow.bias=-.00022;rim.position.set(44,37,18);scene.add(key,key.target,fill,rim)
// A small procedural light probe supplies broad reflections to glazed tile and chased bronze.
function lightProbe(){
 const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d')!,grad=ctx.createLinearGradient(0,0,0,128)
 for(const [p,col] of [[0,'#a3aabb'],[.37,'#e8d8b9'],[.48,'#ffe3ae'],[.53,'#6e777b'],[.72,'#4f5550'],[1,'#262b2b']] as const)grad.addColorStop(p,col)
 ctx.fillStyle=grad;ctx.fillRect(0,0,256,128);ctx.fillStyle='#fff3d2';ctx.fillRect(152,33,39,16)
 const map=new T.CanvasTexture(c);map.mapping=T.EquirectangularReflectionMapping;map.colorSpace=T.SRGBColorSpace
 const generator=new T.PMREMGenerator(renderer);scene.environment=generator.fromEquirectangular(map).texture;generator.dispose();map.dispose()
}
lightProbe()
const lanternLights=[[0,16.1,2.75,7.8],[-5.3,19.1,1.7,5.1],[5.3,19.1,1.7,5.1],[-26,14,-7.9,7],[26,14,-7.9,7],[0,6.7,31.85,5]].map(([x,y,z,distance])=>{
 const lamp=new T.PointLight(0xff9d46,0,distance,2);lamp.position.set(x,y,z);scene.add(lamp);return lamp})
const p=materials(),pagodas=buildPalace(scene,p),rings=armillary(scene),life=procession(scene)
const rangeColor=distantRanges(scene),rays=ritualLight(scene)
const sceneTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,samples:0})
sceneTarget.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
const air=atmosphere(scene,sceneTarget.depthTexture,sceneTarget.texture)
const composer=new EffectComposer(renderer),bloom=new UnrealBloomPass(new T.Vector2(1,1),.90,.19,1.57),wash=finishingPass(),aa=new ShaderPass(FXAAShader)
composer.addPass(air.clouds);composer.addPass(bloom);composer.addPass(wash);composer.addPass(new OutputPass());composer.addPass(aa)
const views={
 hero:{pos:[33,30.9,103],target:[0,16,0],fov:44.5,name:'九霄天宫全景',en:'THE CELESTIAL PANORAMA',num:'壹'},
 gate:{pos:[.32,4.55,35.85],target:[0,15.4,-2],fov:64,name:'南天玉桥仰望',en:'THE SOUTHERN HEAVEN GATE',num:'贰'},
 eaves:{pos:[17.6,28.8,17.2],target:[-.2,22.5,-2.6],fov:54,name:'飞檐星环近景',en:'BENEATH THE GILDED EAVES',num:'叁'},
 zenith:{pos:[3,100,45],target:[0,6,1],fov:50,name:'云巅星阵俯瞰',en:'THE ARMILLARY FROM ABOVE',num:'肆'}
}
type View=keyof typeof views;type Mood='dawn'|'night'|'ink'
const moods:Mood[]=['dawn','night','ink'],names=Object.keys(views) as View[]
let view:View='hero',mood:Mood='dawn',time=0,started=-100,pulse=0,lanternLift=0,paused=false,hidden=false,explicitMute=false,autoOrbit=false
const tint=V(1,0,0),dest=V(1,0,0),audio=new PalaceAudio()
let move:{from:T.Vector3,to:T.Vector3,look:T.Vector3,focus:T.Vector3,start:number,fov:number,endFov:number}|null=null
let last=performance.now(),meanMs=16,frames=0,glide=false,glideStart=0
const glideOffset=V()
function ui(){Object.entries(views).forEach(([k,v])=>{const b=$<HTMLButtonElement>(`[data-view="${k}"]`);b.setAttribute('aria-pressed',String(k===view));b.title=v.name})
 moods.forEach(k=>$<HTMLButtonElement>(`[data-mood="${k}"]`).setAttribute('aria-pressed',String(k===mood)))
 $('#number').textContent=views[view].num;$('#english').textContent=views[view].en;$('#viewTitle').textContent=views[view].name
 $('#sound').setAttribute('aria-pressed',String(audio.active));$('#sound').setAttribute('aria-label',audio.active?'关闭原声':'启用原声')
 document.body.classList.toggle('clean',hidden);$('#restore').hidden=!hidden}
function resize(){const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,1.5);renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);composer.setPixelRatio(dpr);composer.setSize(w,h);sceneTarget.setSize(Math.round(w*dpr),Math.round(h*dpr));aa.uniforms.resolution.value.set(1/(w*dpr),1/(h*dpr));camera.aspect=w/h;camera.updateProjectionMatrix()}
function cam(k:View,instant:boolean){view=k;glide=k==='eaves';glideStart=time+(instant?0:1.65);glideOffset.set(0,0,0);const item=views[k],to=V().fromArray(item.pos),focus=V().fromArray(item.target)
 if(k==='hero'&&innerWidth/innerHeight<1.2){to.sub(focus).multiplyScalar(Math.min(1.9,1.3/(innerWidth/innerHeight))).add(focus)}
 if(instant){move=null;camera.position.copy(to);controls.target.copy(focus);camera.fov=item.fov;camera.updateProjectionMatrix();controls.update()}
 else move={from:camera.position.clone(),to,look:controls.target.clone(),focus,start:0,fov:camera.fov,endFov:item.fov}
 ui()}
function weather(k:Mood,instant:boolean){mood=k;dest.set(k==='dawn'?1:0,k==='night'?1:0,k==='ink'?1:0);if(instant)tint.copy(dest);ui()}
function ceremony(withSound:boolean){if(time-started<8.8)return;started=time;if(withSound){if(!audio.active&&!explicitMute){void audio.set(true).then(()=>{audio.ring();ui()})}else audio.ring()}}
function toggleAudio(){explicitMute=audio.active;void audio.set(!audio.active).then(ui)}
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>cam(b.dataset.view as View,false))
document.querySelectorAll<HTMLButtonElement>('[data-mood]').forEach(b=>b.onclick=()=>weather(b.dataset.mood as Mood,false))
$('#resonance').onclick=()=>ceremony(true);$('#sound').onclick=toggleAudio
$('#hide').onclick=$('#restore').onclick=()=>{hidden=!hidden;ui()}
controls.addEventListener('start',()=>{move=null;glide=false})
addEventListener('keydown',e=>{if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
 if(e.code==='Space'&&(e.target as HTMLElement)?.matches('input,textarea,[contenteditable=true]'))return
 if(e.code==='Space'){e.preventDefault();ceremony(true)}else if(/^[1-4]$/.test(e.key))cam(names[Number(e.key)-1],false)
 else if(e.code==='KeyM')toggleAudio();else if(e.code==='KeyH'){hidden=!hidden;ui()}else if(e.code==='KeyT')weather(moods[(moods.indexOf(mood)+1)%3],false)
})
const color=(n:number)=>new T.Color(n)
const lights=[
 {key:color(0xffdaa0),fill:color(0xd8e4f0),ground:color(0x798584),rim:color(0xffad67),fog:color(0xe5b39b)},
 {key:color(0xb4d7ff),fill:color(0x8eace2),ground:color(0x696778),rim:color(0x91c3ff),fog:color(0x27374c)},
 {key:color(0xf7e1b9),fill:color(0xd2e7dd),ground:color(0x99afa5),rim:color(0xcde5d8),fog:color(0xb4c8ba)}
]
const blended=new T.Color()
const mixColor=(out:T.Color,k:keyof typeof lights[0])=>out.copy(lights[0][k]).multiplyScalar(tint.x).add(blended.copy(lights[1][k]).multiplyScalar(tint.y)).add(blended.copy(lights[2][k]).multiplyScalar(tint.z))
scene.fog=new T.FogExp2(0xd8a98f,.0066)
function lightScene(){rangeColor(tint);const n=tint.y,m=tint.z;for(const lamp of lanternLights)lamp.intensity=.10+4.2*n
 mixColor(key.color,'key');mixColor(fill.color,'fill');mixColor(fill.groundColor,'ground');mixColor(rim.color,'rim');mixColor((scene.fog as T.FogExp2).color,'fog')
 key.intensity=2.8-2.08*n-.75*m;fill.intensity=1.17-.72*n+.17*m;rim.intensity=1.48-.86*n-.52*m
 scene.environmentIntensity=.49-.39*n-.08*m;renderer.toneMappingExposure=.92-.025*n+.01*m
 p.paper.emissiveIntensity=.48+2.38*n+.12*m;p.paper.color.setRGB(1,.97-.11*n,.93-.16*n)
 ;(scene.fog as T.FogExp2).density=.0020+.00025*n+.0018*m
 air.params.uMood.value.copy(tint);wash.uniforms.uMood.value.copy(tint)
}
function integratedPulse(t:number){const integral=(u:number)=>u*u*u-.5*u*u*u*u
 if(t<=0)return 0;if(t<2.8)return 2.8*integral(t/2.8);if(t<=5.25)return 1.4+t-2.8
 const u=T.MathUtils.clamp((t-5.25)/3.4,0,1);return 3.85+3.4*(u-integral(u))}
function step(dt:number){time+=dt;const elapsed=time-started
 pulse=T.MathUtils.smoothstep(elapsed,0,2.8)*(1-T.MathUtils.smoothstep(elapsed,5.25,8.65))
 const resonating=elapsed>=0&&elapsed<8.65;$('#resonance').classList.toggle('active',resonating)
 $('#resonance span').textContent=resonating?'星阵合璧':'星阵共鸣'
 lanternLift+=3.7*(integratedPulse(elapsed)-integratedPulse(elapsed-dt));tint.lerp(dest,1-Math.exp(-dt*3.5));lightScene()
 air.params.uTime.value=time;air.params.uPulse.value=pulse;wash.uniforms.strength.value=pulse
 rays(time,pulse);rings.update(time,pulse,tint.y);life.update(time,tint.y,lanternLift)
 if(move){move.start+=dt;const f=T.MathUtils.smootherstep(move.start,0,1.65);camera.position.lerpVectors(move.from,move.to,f);camera.position.y+=Math.sin(f*Math.PI)*Math.min(8,move.from.distanceTo(move.to)*.12);controls.target.lerpVectors(move.look,move.focus,f);camera.fov=T.MathUtils.lerp(move.fov,move.endFov,f);camera.updateProjectionMatrix();if(f>=1)move=null}
 if(glide&&!move){const dt=Math.max(0,time-glideStart),next=V(.86*Math.sin(dt*.14),.25*Math.sin(dt*.11),-.61*Math.sin(dt*.14));camera.position.add(next).sub(glideOffset);glideOffset.copy(next)}
 controls.autoRotate=autoOrbit;controls.autoRotateSpeed=.18;controls.update(dt);camera.updateMatrixWorld();air.sky.position.copy(camera.position)
 air.uniforms.invProjection.value.copy(camera.projectionMatrixInverse);air.uniforms.camWorld.value.copy(camera.matrixWorld);air.uniforms.eye.value.copy(camera.position)
}
function render(){renderer.info.reset();renderer.setRenderTarget(sceneTarget);renderer.clear();renderer.render(scene,camera);renderer.setRenderTarget(null);composer.render();frames++}
function frame(now:number){const elapsed=Math.max(0,(now-last)/1000);last=now;if(!paused){meanMs=.94*meanMs+.06*Math.min(elapsed*1000,999);step(Math.min(.18,elapsed));render()}requestAnimationFrame(frame)}
type State={view?:View|number,camera?:View|number,mood?:Mood|number,weather?:Mood|number,atmosphere?:Mood|number,time?:number,paused?:boolean,hudHidden?:boolean,autoOrbit?:boolean,resonance?:boolean}
function resolve<T extends string>(value:T|number|undefined,arr:T[]){return typeof value==='number'?arr[Math.max(0,value-1)]:arr.find(k=>k===value)}
function state(s:State){if(Number.isFinite(s.time)){time=Number(s.time);started=-100;lanternLift=0}if(s.paused!==undefined)paused=s.paused;if(s.autoOrbit!==undefined)autoOrbit=s.autoOrbit
 const v=resolve(s.view??s.camera,names),m=resolve(s.mood??s.atmosphere??s.weather,moods);if(v)cam(v,true);if(m)weather(m,true)
 if(s.hudHidden!==undefined)hidden=s.hudHidden;if(s.resonance)ceremony(false);else if(s.resonance===false)started=-100;ui();step(0);render();return metrics()}
function metrics(){
 return {view,mood,time,paused,hudHidden:hidden,audio:audio.active,frames,frameMs:meanMs,camera:{position:camera.position.toArray(),target:controls.target.toArray(),fov:camera.fov},resonance:pulse,lanternLift,ringNormals:rings.groups.map(g=>V(0,0,1).applyQuaternion(g.quaternion).toArray()),ringRadii,ringCenter:ringCenter.toArray(),pagodaSpireTips:pagodas.map(p=>p.toArray()),spireClearanceBound:Math.min(...pagodas.map(p=>ringRadii[0]-.63-p.distanceTo(ringCenter))),spireEnvelopeClearance:Math.min(...pagodas.map(p=>ringRadii[0]-.71-p.distanceTo(ringCenter)-4.6)),cranes:life.birds,lanterns:life.count,satellitePeaks:6,pagodaStoreys:9,mansionsPerRing:28,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,bloomStrength:bloom.strength,shadowMap:'PCFShadowMap',renderer:'WebGL2'}
}
const vec=(p:number[]|T.Vector3)=>Array.isArray(p)?V().fromArray(p):V(p.x,p.y,p.z)
function setPose(p:{position:number[]|T.Vector3,target?:number[]|T.Vector3,fov?:number}|number[],t?:number[]){
 const data=Array.isArray(p)?{position:p,target:t}:p;move=null;glide=false;camera.position.copy(vec(data.position));if(data.target)controls.target.copy(vec(data.target));if(data.fov)camera.fov=T.MathUtils.clamp(data.fov,15,90);camera.updateProjectionMatrix();step(0);render();return metrics().camera
}
function auditTerrain(){
 const cliff=scene.children.filter(o=>o instanceof T.Mesh&&o.material===p.rock),ray=new T.Raycaster(),down=V(0,-1,0)
 const checks:{route:string,samples:number,minimumClearance:number}[]=[]
 function sample(route:string,n:number,path:(t:number)=>T.Vector3,width:number){
  let min=Infinity,count=0;for(let j=0;j<=n;j++)for(const side of [-.85,0,.85]){const point=path(j/n);point.x+=side*width/2;ray.set(V(point.x,60,point.z),down)
   const hit=ray.intersectObjects(cliff,false)[0];if(hit){min=Math.min(min,point.y-hit.point.y);count++}}
  checks.push({route,samples:count,minimumClearance:Number.isFinite(min)?min:60})
 }
 sample('south stair',35,t=>V(0,2.64-Math.round(17*t)*.27,36.2+t*17*.48),4.04)
 sample('processional jade bridge',37,t=>V(0,T.MathUtils.lerp(9.45,2.64,t)+1.55*4*t*(1-t),T.MathUtils.lerp(11.58,27.57,t)),3.82)
 sample('main hall stair',27,t=>V(0,11.43-Math.round(13*t)*(1.98/13),3.66+t*13*.53),4.45)
 return checks
}
Object.assign(window,{__auditKunlunTerrain:auditTerrain,__setDioramaState:state,__advanceSimulation:(dt:number)=>{if(Number.isFinite(dt)&&dt>=0)step(dt);render();return metrics()},__setCameraPose:setPose,__getDioramaMetrics:metrics,__measureKunlunAudio:measureAudio})
resize();cam('hero',true);step(0);renderer.shadowMap.needsUpdate=true;render();$('#loading').hidden=true;last=performance.now();requestAnimationFrame(frame)
addEventListener('resize',()=>{resize();step(0);render()})
