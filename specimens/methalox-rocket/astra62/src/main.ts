import * as T from 'three'
import './style.css'
import {v,mesh,studioMap,mat} from './fabrication'
import {buildEngine} from './engine'
import {effects} from './effects'
import {StandAudio} from './audio'
import {$,modes,views,buildHud,hudState,readouts,positionCards,cardMetrics,type Mode,type View} from './hud'

type Options={view?:View,weather?:Mode,exploded?:boolean,explodeProgress?:number,ignite?:boolean,time?:number,autoOrbit?:boolean}
const root=$('scene')
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13
root.appendChild(renderer.domElement)
const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,90)
const env=studioMap(),pmrem=new T.PMREMGenerator(renderer),envRT=pmrem.fromEquirectangular(env);scene.environment=envRT.texture;scene.environmentIntensity=.73;pmrem.dispose();env.dispose()
const ambient=new T.HemisphereLight(0xe0eeff,0x655743,.51);scene.add(ambient)
const key=new T.DirectionalLight(0xffebcc,2.22);key.position.set(-4,7,6);scene.add(key)
key.castShadow=true;key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.3,far:22})
key.shadow.bias=-.00016;key.shadow.normalBias=.010;key.shadow.radius=2.3
const rim=new T.DirectionalLight(0xcaddff,2.18);rim.position.set(3.5,4,-3.5);scene.add(rim)
const front=new T.DirectionalLight(0xd7e6e9,.42);front.position.set(1,1,5);scene.add(front)
const exhaustLight=new T.PointLight(0x8986ff,7,5,2);exhaustLight.position.set(0,-2.31,.36);scene.add(exhaustLight)
const warm=new T.PointLight(0xff9257,2.3,3,2);warm.position.set(.2,.69,1.04);scene.add(warm)
const engine=buildEngine(scene),fx=effects(scene,engine),audio=new StandAudio()
for(const obj of [engine.engine,engine.mount,engine.stand])obj.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){o.castShadow=true;o.receiveShadow=true}})
engine.stand.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){o.material=o.material.clone();o.material.color.multiplyScalar(.61)}})
const originals=new Map<T.Mesh,T.Material>(),thermalMats=new Map<T.Material,T.MeshStandardMaterial>()
// The inspection palette follows axial location while retaining the fine surface machining.
engine.engine.traverse(obj=>{
 if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
 originals.set(obj,obj.material)
 if(thermalMats.has(obj.material))return
 const m=obj.material.clone();m.metalness=.38;m.roughness=.50
 if(obj.material===mat.black||obj.material===mat.dark){m.transparent=true;m.opacity=.74}
 m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 heatPos;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nheatPos=(modelMatrix*vec4(transformed,1.)).xyz;')
   shader.fragmentShader='varying vec3 heatPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float axial=heatPos.y;
     float heat=.12+.64*exp(-abs(axial-.26)*1.37)+.52*exp(-abs(axial-2.4)*3.)*exp(-abs(abs(heatPos.x)-.90)*2.);
     heat+=.07*sin(axial*19.+heatPos.x*8.);
     vec3 cool=vec3(.026,.033,.070),mid=vec3(.39,.052,.018),high=vec3(1.,.49,.079);
     diffuseColor.rgb=mix(mix(cool,mid,smoothstep(.06,.50,heat)),high,smoothstep(.41,.84,heat))*(.5+.65*diffuseColor.rgb);`)
 }
 thermalMats.set(obj.material,m)
})
const floor=mesh(scene,new T.PlaneGeometry(27,21),new T.ShaderMaterial({
 uniforms:{intensity:{value:1}},transparent:true,depthWrite:false,
 vertexShader:'varying vec2 loc;void main(){loc=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 loc;uniform float intensity;void main(){
 float dist=length(loc*vec2(.14,.25));float fade=(1.-smoothstep(.4,1.23,dist))*intensity;
 vec2 c=loc*1.55;vec2 grid=abs(fract(c-.5)-.5)/max(fwidth(c),vec2(.0001));
 float g=1.-min(min(grid.x,grid.y),1.);float contact=exp(-dot(loc*vec2(.42,.75),loc*vec2(.42,.75)));
 gl_FragColor=vec4(mix(vec3(.012,.017,.018),vec3(.47,.54,.53),g*.67),fade*(.36*contact+.21*g));}`
}),[0,-4.36,-.15]);floor.rotation.x=-Math.PI/2
const thermalMapping=(yes:boolean)=>{for(const [obj,m] of originals)obj.material=yes?thermalMats.get(m)!:m}
let mode:Mode='staticfire',view:View='hero',time=0,progress=0,wantProgress=0,auto=false,manual=false
let holdPose=false,ignitionStart=-100,zoom=1,azimuth=0,elevation=0,w=1,h=1,fps=60,lastTelemetry=-100,dirty=true,lastFrame=performance.now(),lastMode:Mode|undefined
const clamp=T.MathUtils.clamp
buildHud()
function setMode(x:Mode){
 mode=x;hudState(mode,view);audio.mode(mode);dirty=true
 if(x===lastMode)return;lastMode=x
 const cold=x==='chilldown',hot=x==='thermal'
 thermalMapping(hot)
 key.color.setHex(cold?0xc7e7ff:hot?0xffb97d:0xffebcf)
 rim.color.setHex(cold?0xb5e9ff:hot?0xffc290:0xc4dcff)
 front.color.setHex(cold?0xd1e9fa:hot?0xffc5a0:0xdce6e5)
 exhaustLight.color.setHex(hot?0xff830e:0x8982ff);exhaustLight.intensity=cold?0:7
 warm.intensity=cold?0:2.9;renderer.toneMappingExposure=hot?.90:.96
 mat.ice.color.setHex(cold?0xd0edfa:0xb9d1d9)
}
function setView(x:View,snap:boolean){
 view=x;wantProgress=x==='explode'?1:0;if(snap)progress=wantProgress
 auto=false;holdPose=false;azimuth=0;elevation=0;zoom=1;dirty=true
 engine.stand.visible=x==='hero';floor.visible=x==='hero'
 hudState(mode,view)
}
function pose(){
 if(holdPose)return
 const compact=w<=730
 const sidebar=compact?0:($('identity').offsetWidth-$('conditions').offsetWidth)*.5
 let extent=view==='hero'?8.93:view==='detail'?3.88:8.70
 if(view==='explode')extent+=progress*.26
 const minWidth=view==='hero'?5.65:view==='explode'?9.35:5.7
 if(compact)extent=Math.max(extent*(view==='detail'?1.45:1.27),minWidth*h/w);else if(w<1020)extent=Math.max(extent,minWidth*h/Math.max(w*.51,260))
 extent*=zoom
 const cy=view==='hero'?-.30:view==='detail'?1.44:.90
 const target=v(0,cy,view==='detail'?.10:0)
 const yaw=(view==='hero'?.47:view==='detail'?.46:.35)+azimuth+(auto?Math.sin(time*.105)*.30:0)
 const pitch=(view==='hero'?.168:view==='detail'?-.32:.15)+elevation
 camera.position.set(target.x+20*Math.sin(yaw)*Math.cos(pitch),target.y+20*Math.sin(pitch),target.z+20*Math.cos(yaw)*Math.cos(pitch))
 camera.up.set(0,1,0);camera.lookAt(target)
 const shift=(view==='explode'?0:sidebar)/h*extent
 const lift=compact&&view!=='explode'?extent*.092:view==='explode'?extent*.039:0
 camera.left=-extent*w/h*.5-shift;camera.right=extent*w/h*.5-shift;camera.top=extent*.5+lift;camera.bottom=-extent*.5+lift
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function dimensions(){
 w=root.clientWidth;h=root.clientHeight;renderer.setSize(w,h,false);pose();dirty=true
}
function ignition(){
 manual=false;ignitionStart=time
 if(view==='explode')setView('hero',true)
 setMode('staticfire');audio.ignition()
}
function draw(){
 pose()
 const elapsed=time-ignitionStart,firing=elapsed>=0&&elapsed<4.6
 const boost=firing?Math.sin(Math.min(elapsed/4.6,1)*Math.PI):0
 const throttle=mode==='chilldown'?0:firing?.22+.78*Math.min(1,elapsed/1.22):1
 const sweep=view==='explode'?0:firing?.117*boost*Math.sin(elapsed*4.3):mode==='chilldown'?0:.008*Math.sin(time*1.1)
 engine.animate(time,progress,sweep,mode==='chilldown'?2.5:9.9+throttle*7.5)
 exhaustLight.intensity=(mode==='chilldown'||progress>.1)?0:6.9+boost*1.45+.20*Math.sin(time*15.5)
 fx.update(time,mode,progress,camera,boost,h/(camera.top-camera.bottom)*renderer.getPixelRatio(),throttle)
 if(dirty||Math.abs(time-lastTelemetry)>.10){readouts(time,mode,throttle,firing);lastTelemetry=time;dirty=false}
 renderer.render(scene,camera)
 if(view==='explode'){
   const pts=engine.anchors.map(a=>{const p=a.getWorldPosition(new T.Vector3()).project(camera);return new T.Vector2((p.x+1)*w/2,(1-p.y)*h/2)})
   positionCards(pts,w,h,progress)
 }
}
function advance(dt:number){
 time+=dt;const d=wantProgress-progress
 progress+=Math.sign(d)*Math.min(Math.abs(d),dt*1.8);draw()
}
function resume(){manual=false;lastFrame=performance.now()}
function tick(now:number){
 const dt=(now-lastFrame)/1000;lastFrame=now
 if(!manual&&dt>0){
   fps+=.057*(Math.min(240,1/Math.max(.001,dt))-fps);advance(Math.min(.15,dt))
 }
 requestAnimationFrame(tick)
}
function program(opts:Options){
 if(w!==root.clientWidth||h!==root.clientHeight)dimensions()
 manual=true
 if(opts.time!==undefined&&Number.isFinite(opts.time))time=opts.time
 if(opts.view&&views.includes(opts.view))setView(opts.view,true)
 if(opts.exploded===true&&view!=='explode')setView('explode',true)
 if(opts.exploded===false&&view==='explode')setView('hero',true)
 if(opts.explodeProgress!==undefined){const p=clamp(opts.explodeProgress,0,1);if(p>0&&view!=='explode')setView('explode',true);wantProgress=progress=p}
 if(opts.weather&&modes.includes(opts.weather))setMode(opts.weather)
 if(opts.ignite!==undefined){if(opts.ignite){ignition();manual=true}else ignitionStart=-100}
 if(opts.autoOrbit!==undefined)auto=opts.autoOrbit
 dirty=true;draw()
}
Object.assign(window,{
 __setDioramaState:program,
 __advanceSimulation:(dt:number)=>{if(Number.isFinite(dt)&&dt>=0){manual=true;advance(dt)}},
 __setCameraPose:(pos:[number,number,number],target:[number,number,number])=>{manual=true;holdPose=true;camera.position.set(...pos);camera.lookAt(v(...target));camera.updateMatrixWorld();draw()},
 __getDioramaMetrics:()=>({fps:+fps.toFixed(1),assemblyCount:engine.assemblyCount,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,weather:mode,view,exploded:view==='explode',explodeProgress:progress,...cardMetrics()}),
 __sampleStandAudio:()=>{if(!audio.analyser)return null;const a=new Float32Array(audio.analyser.fftSize);audio.analyser.getFloatTimeDomainData(a);return {rms:Math.sqrt(a.reduce((s,n)=>s+n*n,0)/a.length),peak:a.reduce((s,n)=>Math.max(s,Math.abs(n)),0)}}
})
for(const button of document.querySelectorAll<HTMLButtonElement>('.mode'))button.onclick=()=>{resume();setMode(button.dataset.mode as Mode);draw()}
for(const button of document.querySelectorAll<HTMLButtonElement>('.view-btn'))button.onclick=()=>{resume();setView(button.dataset.view as View,false);draw()}
$('ignite').onclick=()=>{ignition();draw()}
$('sound').onclick=async()=>{const enabled=await audio.toggle(mode);$('sound').setAttribute('aria-pressed',String(enabled));$('sound-symbol').setAttribute('d',enabled?'M13 7q4 3 0 6m2-9q7 6 0 12':'m13 8 4 4m0-4-4 4')}
const spread=$('spread') as HTMLInputElement;spread.oninput=()=>{resume();progress=wantProgress=spread.valueAsNumber/100;draw()}
window.addEventListener('keydown',event=>{
 if(event.repeat||event.altKey||event.ctrlKey||event.metaKey)return
 if((event.target as HTMLElement).tagName==='INPUT'&&event.key.startsWith('Arrow'))return
 const k=event.key.toLowerCase()
 if(k==='m')$('sound').click()
 else if(k==='3'){resume();setMode(modes[(modes.indexOf(mode)+1)%3]);draw()}
 else if(['1','2','4'].includes(k)){resume();setView(views[{'1':0,'2':1,'4':2}[k]!],false);draw()}
 else if(k===' '){event.preventDefault();ignition();draw()}
})
let drag: {x:number,y:number,id:number}|null=null
root.onpointerdown=ev=>{resume();holdPose=false;auto=false;drag={x:ev.clientX,y:ev.clientY,id:ev.pointerId};root.setPointerCapture(ev.pointerId);root.classList.add('grabbing')}
root.onpointermove=ev=>{if(!drag||drag.id!==ev.pointerId)return;azimuth-=(ev.clientX-drag.x)*.006;elevation=clamp(elevation+(ev.clientY-drag.y)*.005,-.62,.78);drag.x=ev.clientX;drag.y=ev.clientY;draw()}
root.onpointerup=root.onpointercancel=()=>{drag=null;root.classList.remove('grabbing')}
root.addEventListener('wheel',ev=>{ev.preventDefault();resume();holdPose=false;zoom=clamp(zoom*Math.exp(ev.deltaY*.001),.58,1.55);draw()},{passive:false})
new ResizeObserver(()=>{dimensions();draw()}).observe(root)
setMode('staticfire');setView('hero',true);dimensions();draw();requestAnimationFrame(tick)
