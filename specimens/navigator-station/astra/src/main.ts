import './style.css';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { V,Y } from './hardware';
import { createMaterials,installEnvironment } from './materials';
import { buildStation,makeTraffic } from './station';
import { createCosmos,type Weather } from './cosmos';
import { ExhibitHUD,type View } from './hud';
import { FlightAudio } from './audio';

interface Options{view?:View;weather?:Weather;exploded?:boolean;explodeProgress?:number;ignite?:boolean;hudHidden?:boolean;time?:number;autoOrbit?:boolean;}
interface Metrics{fps:number;triangles:number;drawCalls:number;weather:Weather;view:View;exploded:boolean;explodeProgress:number;calloutCount:number;calloutOverlaps:number;calloutOutOfBounds:number;}
declare global{interface Window{
  __setDioramaState:(opts:Options)=>void;__advanceSimulation:(dt:number)=>void;__setCameraPose:(pos:[number,number,number],target:[number,number,number])=>void;__getDioramaMetrics:()=>Metrics;
}}
const canvas=document.querySelector<HTMLCanvasElement>('#space')!;
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.99;renderer.outputColorSpace=T.SRGBColorSpace;
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false);
const scene=new T.Scene();scene.background=new T.Color(0x080b11);
const camera=new T.PerspectiveCamera(34.8,innerWidth/innerHeight,.12,720);
camera.up.set(-.245,.968,-.055).normalize();
const presets:Record<View,{position:T.Vector3,target:T.Vector3}>={
  hero:{position:V(34.9,16.1,44.7),target:V(.36,.20,-.44)},
  detail:{position:V(26.8,4.40,8.65),target:V(13.1,.08,.54)},
  explode:{position:V(30.5,24.4,78.5),target:V(.75,-1.34,-.3)}
};
camera.position.copy(presets.hero.position);camera.lookAt(presets.hero.target);camera.updateMatrixWorld();
const heroBasis=camera.quaternion.clone();
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.dampingFactor=.085;controls.rotateSpeed=.55;controls.zoomSpeed=.77;controls.panSpeed=.72;
controls.minDistance=3;controls.maxDistance=150;controls.target.copy(presets.hero.target);controls.update();
const sun=new T.DirectionalLight(0xfff2dc,3.35);sun.position.set(-16,23,13);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.near=.1;sun.shadow.camera.far=103;
sun.shadow.bias=-.00016;sun.shadow.normalBias=.021;sun.shadow.radius=1.2;scene.add(sun,sun.target);
const celestialFill=new T.DirectionalLight(0xf5a26f,1.32);celestialFill.position.set(16,-6,-9);
const rim=new T.DirectionalLight(0xbddfff,2.05);rim.position.set(-16,11,-14);
const hemi=new T.HemisphereLight(0xc5d8ea,0x6a5545,.29);
const alertLight=new T.PointLight(0xff381b,0,17,2);alertLight.position.set(11,3,4);scene.add(celestialFill,rim,hemi,alertLight);
const mats=createMaterials(renderer);installEnvironment(renderer,scene);
const station=buildStation(mats),traffic=makeTraffic(mats),cosmos=createCosmos(renderer,heroBasis);
scene.add(cosmos.root,station.root,traffic.root);
const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples),depthBuffer:true});
const composer=new EffectComposer(renderer,target);composer.setSize(innerWidth,innerHeight);composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.29,.32,1.00);composer.addPass(bloom);
const cinema=new ShaderPass({uniforms:{tDiffuse:{value:null},resolution:{value:new T.Vector2(innerWidth,innerHeight)},time:{value:0}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 resolution;uniform float time;varying vec2 v;
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  void main(){vec2 q=v-.5,px=1./max(resolution,vec2(1.)),d=q*dot(q,q)*px*1.15;
  vec3 c=texture2D(tDiffuse,v).rgb;c.r=texture2D(tDiffuse,v+d).r;c.b=texture2D(tDiffuse,v-d).b;
  vec3 streak=vec3(0.);for(int i=1;i<=3;i++){vec2 off=vec2(float(i)*5.*px.x,0.);streak+=(max(texture2D(tDiffuse,v+off).rgb-1.25,0.)+max(texture2D(tDiffuse,v-off).rgb-1.25,0.))/float(i);}
  c+=streak*vec3(.012,.013,.015);float l=dot(c,vec3(.2126,.7152,.0722));c*=mix(vec3(.975,.993,1.035),vec3(1.023,1.004,.979),smoothstep(.038,.70,l));
  float hi=max(c.r,max(c.g,c.b));if(hi>3.2)c*=(3.2+1.25*(1.-exp(-(hi-3.2)/1.25)))/max(hi,1.e-5);
  c*=1.-.23*smoothstep(.10,.55,dot(q,q));float grain=hash(gl_FragCoord.xy+floor(time*18.)*.72)-.5;c+=grain*(.0011+.0031*min(l,1.));gl_FragColor=vec4(max(c,vec3(0.)),1.);}`});
composer.addPass(cinema);composer.addPass(new OutputPass());
renderer.info.autoReset=false;
const hud=new ExhibitHUD(station),audio=new FlightAudio();
const S={time:0,weather:'jupiter' as Weather,view:'hero' as View,exploded:false,e:0,autoOrbit:true,hudHidden:false,ignition:-1};
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a:number,b:number,x:number)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
let fixed=false,customCamera=false,last=performance.now(),fps=0,triangles=0,draws=0,lastShadow=-1;
let trans:{from:T.Vector3,look:T.Vector3,elapsed:number}|null=null;
let separation:{from:number,to:number,elapsed:number}|null=null;
const desired=V(),aim=V();
function pose(){
  const p=presets[S.view];aim.copy(p.target);desired.copy(p.position).sub(p.target);
  if(innerWidth/innerHeight<1.28)desired.multiplyScalar(Math.min(2.17,1.32/(innerWidth/innerHeight)));
  if(S.autoOrbit){const w=S.view==='detail'?.051:.078;desired.applyAxisAngle(Y,Math.sin(S.time*.044)*w);desired.y+=Math.sin(S.time*.067)*.20;}
  desired.add(aim);
}
function place(){
  pose();camera.position.copy(desired);controls.target.copy(aim);camera.lookAt(aim);controls.update(0);camera.updateMatrixWorld();
}
function updateHUD(){hud.state(S.view,S.weather,S.hudHidden,audio.active);}
function setWeather(w:Weather){
  S.weather=w;
  const flare=w==='flare',earth=w==='earth';
  celestialFill.color.set(earth?0x55bcff:flare?0xff522a:0xfcac78);celestialFill.intensity=earth?1.68:flare?2.45:1.22;
  sun.color.set(earth?0xe5f1ff:flare?0xffccb0:0xfff1de);sun.intensity=flare?3.15:4.00;
  rim.color.set(flare?0xff824a:0xacd7ff);rim.intensity=earth?1.76:1.42;
  hemi.groundColor.set(earth?0x355a78:flare?0x754132:0x73513d);
}
function resetPendingDamping(){
  const damping=controls.enableDamping;controls.enableDamping=false;controls.update(0);controls.enableDamping=damping;
}
function chooseView(v:View,animate:boolean){
  resetPendingDamping();S.view=v;S.exploded=v==='explode';customCamera=false;
  if(animate){trans={from:camera.position.clone(),look:controls.target.clone(),elapsed:0};separation={from:S.e,to:S.exploded?1:0,elapsed:0};}
  else{trans=separation=null;S.e=S.exploded?1:0;place();}
  updateHUD();
}
function advance(dt:number){
  S.time+=dt;
  if(separation){
    separation.elapsed+=dt;const s=smooth(0,1.46,separation.elapsed);S.e=T.MathUtils.lerp(separation.from,separation.to,s);if(s===1)separation=null;
  }
  if(trans){
    trans.elapsed+=dt;pose();const s=smooth(0,1.38,trans.elapsed);
    camera.position.lerpVectors(trans.from,desired,s);controls.target.lerpVectors(trans.look,aim,s);camera.lookAt(controls.target);controls.update(dt);
    if(s===1)trans=null;
  }else if(!customCamera&&S.autoOrbit){place();}else controls.update(dt);
}
function render(){
  const b=S.ignition<0?-1:S.time-S.ignition;
  const alarm=b<0?0:smooth(0,.4,b)*(1-smooth(4.85,6.9,b));
  const thrust=b<0?0:smooth(.65,1.8,b)*(1-smooth(4.55,7.15,b));
  const beam=b<0?0:smooth(1.5,2.48,b)*(1-smooth(4.55,6.3,b));
  const shockPhase=b<0?0:clamp((b-2.65)/2.95),shockPower=b<0?0:smooth(2.65,3.24,b)*(1-smooth(4.25,5.6,b));
  station.update(S.time,S.e,S.weather==='flare',thrust,alarm);traffic.update(S.time,S.e);
  alertLight.intensity=(S.weather==='flare'?18*(.52+.48*Math.sin(S.time*3)):0)+alarm*19;
  const sr=23+Math.round(S.e*17);
  if(lastShadow!==sr){const sc=sun.shadow.camera;sc.left=sc.bottom=-sr;sc.right=sc.top=sr;sc.updateProjectionMatrix();lastShadow=sr;}
  cosmos.update(S.time,S.weather,camera,S.e,beam,clamp((b-1.48)/1.94),shockPhase,shockPower);
  cinema.uniforms.time.value=S.time;renderer.info.reset();composer.render(0);
  triangles=renderer.info.render.triangles;draws=renderer.info.render.calls;
  hud.draw(camera,S.view,S.e,S.hudHidden,camera.position.distanceTo(controls.target),b);
}
function run(){fixed=false;last=performance.now();}
async function unlock(){await audio.unlock();updateHUD();}
controls.addEventListener('start',()=>{run();customCamera=true;S.autoOrbit=false;trans=null;void unlock();});
function igniteUser(){
  run();const elapsed=S.ignition<0?-1:S.time-S.ignition;
  if(elapsed>=0&&elapsed<7.25)return;
  setWeather('jupiter');
  if(S.view!=='hero'||S.exploded||customCamera){S.autoOrbit=true;chooseView('hero',true);}
  S.ignition=S.time;updateHUD();
  void (async()=>{await unlock();audio.pulse();})();render();
}
function userView(v:View){run();S.autoOrbit=true;chooseView(v,true);void unlock();}
function userWeather(w:Weather){run();if(w!=='jupiter')S.ignition=-1;setWeather(w);updateHUD();void unlock();render();}
function hide(){S.hudHidden=!S.hudHidden;updateHUD();render();}
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.addEventListener('click',()=>userView(b.dataset.view as View)));
document.querySelectorAll<HTMLButtonElement>('[data-weather]').forEach(b=>b.addEventListener('click',()=>userWeather(b.dataset.weather as Weather)));
document.querySelector('#hideBtn')!.addEventListener('click',hide);document.querySelector('#restore')!.addEventListener('click',hide);
document.querySelector('#audioBtn')!.addEventListener('click',async()=>{await audio.toggle();updateHUD();});
document.querySelector('#igniteBtn')!.addEventListener('click',igniteUser);
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase();if(k==='h')hide();else if(k==='m')void audio.toggle().then(updateHUD);
  else if(k==='1'||k==='2'||k==='4')userView(k==='1'?'hero':k==='2'?'detail':'explode');
  else if(k==='3'){const states:Weather[]=['jupiter','earth','flare'];userWeather(states[(states.indexOf(S.weather)+1)%3]);}
  else if(e.code==='Space'){e.preventDefault();igniteUser();}
});
window.__setDioramaState=(o:Options={})=>{
  fixed=true;trans=null;separation=null;
  if(Number.isFinite(o.time))S.time=o.time!;
  if(typeof o.autoOrbit==='boolean')S.autoOrbit=o.autoOrbit;
  if(o.view&&presets[o.view])chooseView(o.view,false);
  if(o.weather&&['jupiter','earth','flare'].includes(o.weather))setWeather(o.weather);
  if(typeof o.exploded==='boolean'){S.exploded=o.exploded;S.e=S.exploded?1:0;}
  if(Number.isFinite(o.explodeProgress)){
    S.e=clamp(o.explodeProgress!);
    if(o.exploded===undefined&&o.view===undefined)S.exploded=S.e>0;
    if(S.e!==(S.exploded?1:0))separation={from:S.e,to:S.exploded?1:0,elapsed:0};
  }
  if(o.ignite!==undefined)S.ignition=o.ignite?S.time:-1;
  if(o.hudHidden!==undefined)S.hudHidden=o.hudHidden;
  if(!customCamera)place();updateHUD();render();
};
window.__advanceSimulation=(dt:number)=>{fixed=true;if(Number.isFinite(dt))advance(Math.max(0,dt));render();};
window.__setCameraPose=(p,t)=>{
  if(!p||!t||p.length!==3||t.length!==3||![...p,...t].every(Number.isFinite))return;
  fixed=true;customCamera=true;S.autoOrbit=false;trans=null;resetPendingDamping();
  camera.position.fromArray(p);controls.target.fromArray(t);camera.lookAt(controls.target);controls.update(0);camera.updateMatrixWorld();render();
};
window.__getDioramaMetrics=()=>({fps:Math.round(fps*10)/10,triangles,drawCalls:draws,weather:S.weather,view:S.view,exploded:S.exploded,explodeProgress:S.e,...hud.audit()});
window.addEventListener('resize',()=>{
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false);composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();cinema.uniforms.resolution.value.set(innerWidth,innerHeight).multiplyScalar(renderer.getPixelRatio());
  if(!customCamera)place();hud.resize();render();
});
setWeather('jupiter');place();updateHUD();render();
last=performance.now();
function frame(now:number){
  requestAnimationFrame(frame);
  if(fixed)return;
  const dt=(now-last)/1000;last=now;
  if(dt>0&&dt<1.2)fps=fps?fps*.90+.10/dt:1/dt;
  advance(Math.min(.10,Math.max(0,dt)));audio.update();render();
}
requestAnimationFrame(frame);
