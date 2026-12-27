import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import './style.css'
import {assemblyInventory,Parts,V,rand,range,canvas,texture,painted,lamp,steel,glows,label} from './kit'
import {buildArchitecture,towers,groundH,floorH,laundry} from './architecture'
import {base,bridges,alley,signs,wetFloor,signSwings,wetUniforms,steamSprites} from './street'
import {airplane,beacons,vapor,antiCollision,landingBeams} from './aircraft'
import {Soundscape} from './audio'
import {accretions} from './details'

type Mode='hero'|'detail'|'explode'
type Climate='rain'|'dusk'|'typhoon'
interface Options {view?:Mode;weather?:Climate;exploded?:boolean;explodeProgress?:number;flyover?:boolean;time?:number;autoOrbit?:boolean}
const el=<E extends Element=HTMLElement>(q:string)=>document.querySelector<E>(q)!
const frame=el('#exhibit'),surface=el<HTMLCanvasElement>('#scene'),svg=el<SVGSVGElement>('#leaders'),locator=el('#locator')
const renderer=new T.WebGLRenderer({canvas:surface,alpha:true,antialias:true,powerPreference:'high-performance'})
renderer.setClearColor(0x000000,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));renderer.outputColorSpace=T.SRGBColorSpace;renderer.info.autoReset=false
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.4,360)
const controls=new OrbitControls(camera,surface);controls.enableDamping=false;controls.enablePan=false;controls.minDistance=10;controls.maxDistance=170;controls.maxPolarAngle=Math.PI*.71;controls.minPolarAngle=.18;controls.rotateSpeed=.57;controls.zoomSpeed=.65
const light=new T.HemisphereLight('#d2e6eb','#a69376',1.13);scene.add(light)
const key=new T.DirectionalLight('#ffe1ad',2.20);key.position.set(-25,49,38);key.target.position.set(0,5,0);scene.add(key,key.target)
key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-36,right:36,bottom:-35,top:38,far:130});key.shadow.normalBias=.045;key.shadow.bias=-.00014;key.shadow.radius=2
const rim=new T.DirectionalLight('#adcdd7',2.05);rim.position.set(15,24,-24);scene.add(rim)
const fill=new T.DirectionalLight('#bdd6d7',.63);fill.position.set(30,19,24);scene.add(fill)
const model=new T.Group();model.scale.set(1.42,.90,1.13);scene.add(model)
const plinth=new Parts('Obsidian exhibition plinth',model),utility=new Parts('Water mains and Qing foundations',model)
const body=new Parts('Interlocking apartment slabs',model),shell=new Parts('Front neon facade',model)
const core=new Parts('Lightwell rooms and circulation',model),roofs=new Parts('Roofscape',model),street=new Parts('Lung Tsun alley',model)
const rightShell=new Parts('Eastern projecting facade',model)
const deck=new Parts('Street deck and storm channel cover',model)
base(plinth,utility,deck);buildArchitecture(body,shell,roofs,core,rightShell);bridges(core);alley(street);signs(shell,body,core,rightShell);wetFloor(deck.group)
// Rain sheds, layered power feeds and vents interrupt the regular rhythm of the tenement elevations.
for(const [i,b] of towers.entries()){
  if(b.kind==='open')continue
  const host=b.kind==='shell'?(b.x>0?rightShell:shell):body,z=b.z+b.d/2+.48
  for(let f=1+i%3;f<b.n;f+=3){
    const y=groundH+f*floorH-.10,x=b.x+b.w*(i%2?.22:-.21),sz=b.w*.44
    host.box([x,y,z],[sz,.058,.76],i%2?'#6c8079':'#926f56',painted,[.14,0,0])
    for(let j=0;j<sz/.18;j++)host.box([x-sz/2+j*.18,y+.037,z],[.029,.043,.72],'#968f79',steel,[.14,0,0])
    host.wire([b.x-b.w*.47,y+.30,z-.24],[b.x+b.w*.47,y+.49,z-.20],.48,.026,'#393d34',9)
  }
}
for(let i=0;i<4;i++)body.wire([-13.6,16+i*.11,1.9],[6.25,18.3+i*.12,2.17],2.15,.023,'#373a33',15)
for(const [x,z,n] of [[-12,7.99,4],[-2.7,8.90,5],[12.27,9.00,3]]){
  for(let j=0;j<n;j++)street.box([x+j*.17,.01,z],[.083,.025,.71],'#39423f')
}
accretions(shell,body,street,core,utility,roofs,rightShell)
for(const part of [deck,rightShell,plinth,utility,body,shell,core,roofs,street])part.finish()
const jetLayer=new T.Group();scene.add(jetLayer)
const jet=airplane(jetLayer);jet.scale.setScalar(1.12)
const sound=new Soundscape()
const localLights:T.PointLight[]=[]
for(const [x,y,z,color,power,dist,group] of [
  [-12,2.1,8,'#ffa06b',33,6,street.group],[7.7,2.0,8,'#b1e6bd',27,5,street.group],[-5.2,11.8,8.0,'#64ddad',45,7,shell.group],
  [7.1,8,7.8,'#ff7b58',46,7,rightShell.group],[.4,8.6,1.9,'#ffc183',40,7,core.group],[10.4,10,1.6,'#e9c290',30,7,core.group]
] as const){const l=new T.PointLight(color,power,dist,2);l.position.set(x,y,z);group.add(l);localLights.push(l)}
const beaconSweep=new T.SpotLight('#df9768',0,25,.41,.9,1.5)
beaconSweep.position.set(-5,-.73,.15);beaconSweep.target.position.set(-11,-9,0);jet.add(beaconSweep,beaconSweep.target)
const dripGeo=new T.BufferGeometry(),dripArray=new Float32Array(48*6)
const leaks=Array.from({length:48},(_,i)=>({x:[-13.4,-8.2,-4.1,3.7,6.4,10.2][i%6]+range(-.11,.11),z:[7.4,7.35,4.1,2.4,6.85,7.14][i%6],h:range(1.8,5.6),phase:rand()}))
dripGeo.setAttribute('position',new T.BufferAttribute(dripArray,3))
const drips=new T.LineSegments(dripGeo,new T.LineBasicMaterial({color:'#b6d4d2',transparent:true,opacity:.36,depthWrite:false}))
drips.frustumCulled=false;street.group.add(drips)
const footprint=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glows,color:'#06100e',transparent:true,opacity:.80,depthWrite:false}))
footprint.rotation.x=-Math.PI/2;footprint.position.y=-4.11;footprint.scale.set(73,39,1);scene.add(footprint)
const axes=new T.Group();scene.add(axes)
function axis(a:V,b:V,color:string){
  const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(...a),new T.Vector3(...b)])
  const line=new T.Line(geo,new T.LineDashedMaterial({color,dashSize:.34,gapSize:.28,transparent:true,opacity:.6}));line.computeLineDistances();axes.add(line)
}
for(const x of [-15.8,15.8])for(const z of [-8.7,8.7])axis([x,-3,z],[x,29,z],x<0?'#cc9467':'#71b9ad')
axis([-20,-2,0],[21,-2,0],'#ca986e');axis([0,-2,-14],[0,-2,17],'#7dbbaa')
const rainCount=1650,attr=new Float32Array(rainCount*6),ends=new Float32Array(rainCount*2)
for(let i=0;i<rainCount;i++){const p=[range(-18,18),range(0,32),range(-11,12)];attr.set(p,i*6);attr.set(p,i*6+3);ends[i*2+1]=1}
const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(attr,3));rainGeo.setAttribute('tip',new T.BufferAttribute(ends,1))
const rainMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},storm:{value:0},fade:{value:1}},vertexShader:`
uniform float time,storm;attribute float tip;varying float alpha;
void main(){float speed=8.+fract(position.x*.723)*3.+storm*8.;float y=mod(position.y-time*speed,32.);
float lean=.12+storm*.64;vec3 p=vec3(mod(position.x+(32.-y)*lean+18.,36.)-18.,y,position.z);
p+=tip*vec3(-lean,1.,0.)*(.18+storm*.66);
alpha=(1.-smoothstep(11.,18.,abs(p.x)))*(.45+.55*fract(position.z*16.7))*smoothstep(0.,3.,y)*(1.-smoothstep(24.,32.,y));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
fragmentShader:`uniform float storm,fade;varying float alpha;void main(){gl_FragColor=vec4(.62,.77,.79,alpha*(.16+storm*.105)*fade);}`})
// The brightness pass samples only high-luminance pixels, retaining sharp enamel lettering.
const rainLines=new T.LineSegments(rainGeo,rainMat);rainLines.frustumCulled=false;rainLines.scale.set(1.35,.93,1.13);scene.add(rainLines)
const rt=new T.WebGLRenderTarget(1,1,{samples:4,format:T.RGBAFormat,type:T.HalfFloatType,depthBuffer:true})
const mirrorTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true})
const mirrorScene=new T.Scene(),mirrorPairs:{source:T.Mesh,proxy:T.Mesh}[]=[]
const inversion=new T.Matrix4().makeScale(1,-1,1)
model.traverse(object=>{
  if(!(object instanceof T.Mesh)||!(object.material instanceof T.MeshBasicMaterial)||!object.material.map||object.material.transparent)return
  const proxy=new T.Mesh(object.geometry,object.material);proxy.matrixAutoUpdate=false;mirrorScene.add(proxy);mirrorPairs.push({source:object,proxy})
})
wetUniforms.mirror.value=mirrorTarget.texture
const screenScene=new T.Scene(),screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
const screenMat=new T.ShaderMaterial({uniforms:{plate:{value:rt.texture},texel:{value:new T.Vector2()}},depthTest:false,depthWrite:false,
vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
fragmentShader:`varying vec2 u;uniform sampler2D plate;uniform vec2 texel;
vec3 bright(vec2 d){vec3 c=texture2D(plate,u+d*texel).rgb;return c*smoothstep(.92,1.,dot(c,vec3(.2126,.7152,.0722)));}
void main(){vec4 c=texture2D(plate,u);vec3 bloom=(bright(vec2(2.,1.))+bright(vec2(-2.,-1.))+bright(vec2(1.,-2.))+bright(vec2(-1.,2.)))*.019;
vec3 linear=max(vec3(0.),(c.rgb+bloom)/max(.001,c.a));
float peak=max(linear.r,max(linear.g,linear.b));
if(peak>.72)linear*=(.72+.27*(1.-exp(-max(0.,peak-.72)*2.8)))/max(peak,.001);
gl_FragColor=vec4(linear,c.a);
#include <colorspace_fragment>
gl_FragColor.rgb*=c.a;
}`})
screenScene.add(new T.Mesh(new T.PlaneGeometry(2,2),screenMat))
let mode:Mode='hero',weather:Climate='rain',spread=0,desired=0,time=4,manual=false,orbit=false,flyStart:number|null=null,lastShadow=-10
let measuredFps=0,frames=0,frameSeconds=0,w=1,h=1,cameraDirty=true,cameraUser=false
let animation:{from:T.Vector3,look:T.Vector3,zoom:number,ox:number,oy:number,start:number}|null=null
let currentOx=0,currentOy=0
const desiredPos=new T.Vector3(),desiredLook=new T.Vector3();let desiredZoom=1,desiredOx=0,desiredOy=0
const presets={
  rain:{sky:'#adcadb',ground:'#656667',key:'#e0eaf1',power:1.42,rim:'#a0cdd6',fill:.33,hemi:.78,pos:[-27,46,24] as V},
  dusk:{sky:'#f6d9c8',ground:'#ab817d',key:'#ffd392',power:3.82,rim:'#ffb593',fill:.62,hemi:.98,pos:[-39,24,22] as V},
  typhoon:{sky:'#a9c3d9',ground:'#727c84',key:'#c4d5eb',power:2.0,rim:'#c4e1ef',fill:.62,hemi:.92,pos:[18,31,-25] as V}
}
function climate(next:Climate){
  weather=next;frame.dataset.weather=next;el('#met-weather').textContent={rain:'霓虹雨夜',dusk:'维港暮霞',typhoon:'台风骤雨'}[next];const p=presets[next]
  light.color.set(p.sky);light.groundColor.set(p.ground);light.intensity=p.hemi;key.color.set(p.key);key.intensity=p.power;key.position.set(...p.pos)
  rim.color.set(p.rim);fill.intensity=p.fill;rainLines.visible=next!=='dusk';rainMat.uniforms.storm.value=next==='typhoon'?1:0
  rainGeo.setDrawRange(0,next==='typhoon'?rainCount*2:1450)
  wetUniforms.wet.value=next==='dusk'?.28:1;wetUniforms.light.value=next==='dusk'?1.50:.95
  document.querySelectorAll<HTMLElement>('[data-climate]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.climate===next)))
  sound.weather(next);renderer.shadowMap.needsUpdate=true
}
const vec=(p:V)=>new T.Vector3(...p)
function offset(ox:number,oy:number){currentOx=ox;currentOy=oy;camera.setViewOffset(w,h,-ox,-oy,w,h)}
function poseForView(){
  const small=w<=750
  // Fit the actual silhouette of the tiers and the banking aircraft to the available plate.
  const samples:T.Vector3[]=[]
  function corner(x:number,y:number,z:number){samples.push(new T.Vector3(x,y,z))}
  const detail=mode==='detail',cad=mode==='explode',spreadFit=cad?1:0
  const look=detail?vec([.6,10.1,-1.0]):vec([0,cad?11.7:10.1,0])
  const rel=detail?vec([-2.6,-7.90,28]):vec(cad?[31,24,86]:[34,31,75])
  desiredPos.copy(look).add(rel);desiredLook.copy(look)
  const fitting=new T.PerspectiveCamera(33,w/h,.4,360);fitting.position.copy(desiredPos);fitting.lookAt(look);fitting.updateMatrixWorld()
  for(const side of [-1,1])for(const front of [-1,1])corner(side*17,-4.5,front*10.6)
  for(const b of towers)for(const k of [-1,1])for(const j of [-1,1]){
    corner(b.x+k*b.w/2,groundH+b.n*floorH+2.7+spreadFit*7.25,b.z+j*b.d/2-spreadFit*1.7)
    if(b.kind==='shell')corner(b.x+k*b.w/2+spreadFit*(b.x>0?5.35:-5.2),.1+spreadFit*2.4,b.z+j*b.d/2+spreadFit*5.7)
  }
  if(detail){samples.length=0;for(const x of [-10.65,8.0])for(const z of [7.10,9.0])corner(x,.05,z)}
  for(const point of samples)point.multiply(model.scale)
  const aircraft=new T.Object3D();aircraft.scale.setScalar(1.12);aircraft.rotation.order='YXZ';aircraft.rotation.set(.25,.99,-.046,'YXZ');aircraft.position.set(-1.8,24.8+spreadFit*8.4,-.65-spreadFit*1.8);aircraft.updateMatrix()
  for(const pt of [[-11.4,0,0],[10.3,4.5,0],[4,.55,11.2],[4,.55,-11.2]] as V[])samples.push(vec(pt).applyMatrix4(aircraft.matrix))
  const ndc=samples.map(p=>p.project(fitting)),xs=ndc.map(p=>p.x*w/2),ys=ndc.map(p=>-p.y*h/2)
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
  const left=small?(cad?w*.18:10):(cad?w*.175:detail?Math.min(320,w*.23):Math.min(290,w*.215)),right=small?(cad?w*.82:w-10):(cad?w*.825:detail?w-52:w-65)
  const top=small?(cad?134:145):(cad?89:detail?102:85),bottom=h-(small?84:cad?133:100)
  desiredZoom=Math.min((right-left)/(maxX-minX),(bottom-top)/(maxY-minY))
  desiredOx=(right+left)/2-w/2-desiredZoom*(minX+maxX)/2
  desiredOy=(top+bottom)/2-h/2-desiredZoom*(minY+maxY)/2
}
function applyCamera(){
  camera.position.copy(desiredPos);controls.target.copy(desiredLook);camera.zoom=desiredZoom;offset(desiredOx,desiredOy);camera.updateProjectionMatrix();controls.update()
}
function choose(next:Mode,smooth:boolean){
  const previous=mode;mode=next;frame.dataset.view=next;desired=next==='explode'?1:0;cameraUser=false;poseForView()
  animation=smooth&&previous!==next?{from:camera.position.clone(),look:controls.target.clone(),zoom:camera.zoom,ox:currentOx,oy:currentOy,start:time}:null
  if(!animation)applyCamera()
  if(!smooth)spread=desired
  el('#sub').textContent=next==='detail'?'龙津路 · 滴水暗巷':'立体迷宫与启德客机'
  el('#note').innerHTML=next==='detail'?'抬头是横跨天井的走廊，<br>低头是雨水里摇晃的招牌。':'铁笼外的霓虹，天井下的街市。<br>沿一道剖面，走进八十年代的九龙。'
  el('#plate-en').textContent=next==='detail'?'STREET SECTION':'URBAN ARCHAEOLOGY'
  document.querySelectorAll<HTMLElement>('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===next)))
  renderer.shadowMap.needsUpdate=true;cameraDirty=true
}
function resize(){
  w=innerWidth;h=frame.clientHeight;renderer.setSize(w,h,false);const px=renderer.getPixelRatio();rt.setSize(Math.round(w*px),Math.round(h*px));screenMat.uniforms.texel.value.set(1/(w*px),1/(h*px));mirrorTarget.setSize(Math.round(w*px*.64),Math.round(h*px*.64));camera.aspect=w/h
  poseForView();applyCamera();animation=null;cameraDirty=true
}
function fly(){
  flyStart=time;sound.fly();el('#flight-label').textContent='Approach in progress'
}
function movement(dt:number){
  if(animation){
    const t=Math.min(1,Math.max(0,(time-animation.start)/.88)),u=t*t*(3-2*t)
    camera.position.lerpVectors(animation.from,desiredPos,u);controls.target.lerpVectors(animation.look,desiredLook,u);camera.zoom=T.MathUtils.lerp(animation.zoom,desiredZoom,u)
    offset(T.MathUtils.lerp(animation.ox,desiredOx,u),T.MathUtils.lerp(animation.oy,desiredOy,u));camera.updateProjectionMatrix();controls.update()
    if(t>=1)animation=null
  }
  if(Math.abs(desired-spread)>.0001){
    spread=T.MathUtils.damp(spread,desired,4.8,dt);if(Math.abs(desired-spread)<.001)spread=desired
    renderer.shadowMap.needsUpdate=true;cameraDirty=true
  }
  const p=spread
  deck.group.position.set(.2*p,1.72*p,-1.42*p)
  utility.group.position.set(0,-.04*p,4.1*p);body.group.position.set(1.5*p,2.1*p,-1.5*p)
  shell.group.position.set(-5.2*p,2.4*p,5.7*p);core.group.position.set(4.7*p,3.3*p,.2*p)
  rightShell.group.position.set(5.35*p,2.4*p,6.3*p)
  street.group.position.set(.20*p,.78*p,4.6*p);roofs.group.position.set(.15*p,7.25*p,-1.7*p);jetLayer.position.set(.7*p,8.4*p,-1.8*p)
  axes.scale.copy(model.scale);axes.visible=p>.1
  let progress=-1,wake=0
  if(flyStart!==null){
    progress=Math.max(0,(time-flyStart)/8)
    if(progress>=1){flyStart=null;progress=-1;el('#flight-label').textContent='Trigger flyover'}
    else wake=Math.sin(progress*Math.PI)**2
  }
  // Pass across the display and return beyond the rear edge in one continuous circuit.
  const arc=progress<0?0:progress*2*Math.PI
  const dx=-17*Math.sin(arc),dz=-7.2*(1-Math.cos(arc)),heading=.99
  const approachTurn=progress<0?0:Math.atan2(-7.2*Math.sin(arc),17*Math.cos(arc))
  jet.position.set(-1.8+dx*Math.cos(heading)+dz*Math.sin(heading),24.8+Math.sin(time*.54)*.13-1.3*wake+(weather==='typhoon'?3.2:1.7)*(1-Math.cos(arc)),-.65-dx*Math.sin(heading)+dz*Math.cos(heading))
  jet.rotation.set(.25+.018*Math.sin(time*.45)+wake*.21,heading+approachTurn,-.046+.01*Math.sin(time*.47)-wake*.061,'YXZ')
  beacons.forEach((s,i)=>{s.material.opacity=.32+.57*Math.max(0,Math.sin(time*4.4+i*.6))**9})
  for(const m of vapor)(m.material as T.ShaderMaterial).uniforms.strength.value=.115+wake*.30+(weather==='typhoon'?.11:0)
  const pulse=Math.max(0,Math.cos(time*3.75))**16
  antiCollision.forEach((s,i)=>{s.material.opacity=.09+pulse*(i?.64:.82)})
  beaconSweep.intensity=weather==='typhoon'?90*pulse:0
  beaconSweep.target.position.set(-10,-9,Math.sin(time*3.75)*7)
  for(const beam of landingBeams)(beam.material as T.ShaderMaterial).uniforms.intensity.value=weather==='dusk'?.015:weather==='typhoon'?.085:.053
  drips.visible=weather!=='dusk'
  if(drips.visible){leaks.forEach((d,i)=>{
    const f=(d.phase+time*(weather==='typhoon'?1.31:.91))%1,yy=d.h*(1-f*f),x=d.x+f*f*(weather==='typhoon'?.27:.045)
    dripArray.set([x,yy,d.z,x,Math.max(0,yy-.09-f*.072),d.z],i*6)
  });dripGeo.attributes.position.needsUpdate=true}
  laundry.forEach((m,i)=>{m.rotation.x=.07+Math.sin(time*(weather==='typhoon'?5.4:2.8)+i)*(.045+wake*.32+(weather==='typhoon'?.27:0))})
  signSwings.forEach((g,i)=>{g.rotation.z=Math.sin(time*2.4+i)*(.004+(weather==='typhoon'?.031:0)+wake*.026)})
  localLights[1].intensity=27*(1-(weather==='typhoon'?.26:wake*.40)*Math.max(0,Math.sin(time*18)*Math.sin(time*29)))
  steamSprites.forEach((s,i)=>{const k=(time*.49+i*.25)%1;s.position.y=1.55+k*.96;s.position.x=1.37+k*.15;s.material.opacity=.13*Math.sin(Math.PI*k)})
  wetUniforms.time.value=time;rainMat.uniforms.time.value=time;rainMat.uniforms.fade.value=1-p*.73
  if(orbit&&!animation&&dt>0){
    const rel=camera.position.clone().sub(controls.target);rel.applyAxisAngle(new T.Vector3(0,1,0),dt*.062);camera.position.copy(rel.add(controls.target));controls.update()
  }
  if(flyStart!==null&&Math.abs(time-lastShadow)>.14){renderer.shadowMap.needsUpdate=true;lastShadow=time}
}
const defs=[
 ['01','启德低空航廊','KAI TAK APPROACH','+1',jet,[-7,0,.5]],
 ['02','鱼骨天线与天台水箱','ROOFTOP SERVICES','+1',roofs.group,[-9,21.4,-4]],
 ['03','铁笼阳台与霓虹招牌','FACADE SHELL','0',shell.group,[-6,10.3,7.1]],
 ['04','龙津路湿巷与烧腊档','STREET FRONT','0',street.group,[-10,1.2,8.2]],
 ['05','天光竖井与起居间','LIGHTWELL ROOMS','0',core.group,[10,13.4,0]],
 ['06','架空走廊与楼梯','SKYBRIDGE NETWORK','0',core.group,[3.2,7.8,3.2]],
 ['07','天后古庙庭院','TEMPLE COURTYARD','0',core.group,[-.3,1.75,4.51]],
 ['08','清代墙基与给排水管','SUBSURFACE WORKS','−1',utility.group,[10,-1.35,8.6]]
] as const
const cards=defs.map(([n,title,en,tier],i)=>{
  const c=document.createElement('div');c.className='call '+(i>3?'right':'left');c.innerHTML='<span class="code">'+n+'</span><div><b>'+title+'</b><small>'+en+'</small></div><sup>'+tier+'</sup>';el('#labels').append(c);return c
})
const project=(g:T.Object3D,p:readonly [number,number,number])=>{
  const v=new T.Vector3(...p);g.localToWorld(v);v.project(camera);return {x:(v.x+1)*w/2,y:(1-v.y)*h/2}
}
function path(d:string,stroke:string,opacity=.6){return '<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width=".85" opacity="'+opacity+'"/>'}
function dot(x:number,y:number,color:string){return '<circle cx="'+x+'" cy="'+y+'" r="2.25" fill="'+color+'"/>'}
let lastLayoutKey=''
function annotations(){
  const cad=mode==='explode'&&spread>.01,key=mode+w+'-'+h+cad
  if(cameraDirty||key!==lastLayoutKey){
    const small=w<=750,margin=small?7:Math.max(27,w*.027),cw=small?Math.min(w*.26,145):Math.min(w*.167,233)
    for(let i=0;i<8;i++){
      const c=cards[i];c.style.display=cad?'flex':'none';c.style.width=cw+'px'
      c.style.left=(i<4?margin:w-margin-cw)+'px'

    }
    if(cad){
      const firstY=Math.max(small?132:h*.23,el('.climate').getBoundingClientRect().bottom+12)
      const lastY=Math.min(el('#progress').getBoundingClientRect().top,el('.dock').getBoundingClientRect().top)-12
      for(const column of [cards.slice(0,4),cards.slice(4)]){
        const heights=column.map(c=>c.getBoundingClientRect().height)
        const gap=Math.max(3,(lastY-firstY-heights.reduce((sum,height)=>sum+height,0))/3)
        let y=firstY
        column.forEach((card,i)=>{card.style.top=y+'px';y+=heights[i]+gap})
      }
    }
    el<HTMLInputElement>('#spread').value=String(Math.round(spread*100));el('output').textContent=Math.round(spread*100)+'%'
    lastLayoutKey=key;cameraDirty=false
  }
  let markup=''
  if(cad){
    cards.forEach((c,i)=>{
      const b=c.getBoundingClientRect(),left=i<4,start=left?b.right:b.left,sy=b.top+b.height/2,point=project(defs[i][4],defs[i][5]),col=left?'#d5a47a':'#8bbbad',elbow=start+(left?1:-1)*(w<=750?7:23)
      markup+=path('M'+start+' '+sy+'H'+elbow+'L'+point.x+' '+point.y,col,.66)+dot(point.x,point.y,col)
    })
  }
  locator.style.display=mode==='hero'&&!cameraUser&&w>850?'block':'none'
  if(locator.style.display==='block'){
    const p=project(jet,[8.4,2.45,.07]),lx=Math.min(w-136,p.x+85),ly=Math.max(159,p.y-30)
    if(lx>p.x+29&&ly<h*.65&&p.x>w*.25){
      locator.style.left=(lx+5)+'px';locator.style.top=(ly-6)+'px'
      markup+=path('M'+p.x+' '+p.y+'l15 -8L'+(lx-20)+' '+ly+'H'+lx,'#cfb596',.55)+dot(p.x,p.y,'#dab78c')
    }else locator.style.display='none'
  }
  if(svg.innerHTML!==markup)svg.innerHTML=markup
}
let triangles=0,drawCalls=0
function render(dt=0){
  movement(dt);renderer.info.reset();scene.updateMatrixWorld(true)
  for(const {source,proxy} of mirrorPairs){proxy.matrix.multiplyMatrices(inversion,source.matrixWorld);proxy.matrixWorldNeedsUpdate=true}
  const update=renderer.shadowMap.needsUpdate
  renderer.setRenderTarget(mirrorTarget);renderer.render(mirrorScene,camera);renderer.shadowMap.needsUpdate=update
  renderer.setRenderTarget(rt);renderer.render(scene,camera)
  renderer.setRenderTarget(null);renderer.render(screenScene,screenCamera);triangles=renderer.info.render.triangles;drawCalls=renderer.info.render.calls;annotations()
}
function metrics(){
  const visible=cards.filter(c=>c.style.display!=='none').map(c=>c.getBoundingClientRect()),rects=[...document.querySelectorAll<HTMLElement>('.hud')].filter(e=>e.getClientRects().length>0).map(e=>e.getBoundingClientRect())
  function intersects(a:DOMRect,b:DOMRect){return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}
  let overlaps=0,hudOverlaps=0,out=0
  visible.forEach((a,i)=>{for(const b of visible.slice(i+1))if(intersects(a,b))overlaps++;if(a.x<0||a.y<0||a.right>w||a.bottom>h)out++;for(const b of rects)if(intersects(a,b))hudOverlaps++})
  return {assemblyCount:Object.values(assemblyInventory).reduce((n,c)=>n+c,0),assemblyInventory:{...assemblyInventory},fps:+measuredFps.toFixed(1),triangles,drawCalls,weather,view:mode,exploded:spread>.001,explodeProgress:spread,calloutCount:visible.length,calloutOverlaps:overlaps,calloutOutOfBounds:out,calloutHudOverlaps:hudOverlaps,time,flyover:flyStart!==null,audioEnabled:sound.enabled,soundscapeRms:sound.rms,soundscapePeak:sound.peak}
}
function setState(opts:Options){
  manual=true;animation=null
  if(w!==innerWidth||h!==frame.clientHeight)resize()
  if(opts.time!==undefined&&Number.isFinite(opts.time))time=opts.time
  if(opts.weather)climate(opts.weather)
  if(opts.view)choose(opts.view,false)
  if(opts.exploded!==undefined&&!opts.view)choose(opts.exploded?'explode':'hero',false)
  if(opts.explodeProgress!==undefined){
    const p=T.MathUtils.clamp(opts.explodeProgress,0,1)
    if(!opts.view&&p>0&&mode!=='explode')choose('explode',false)
    spread=desired=p
  }else if(opts.exploded!==undefined){spread=desired=opts.exploded?1:0}
  if(opts.autoOrbit!==undefined)orbit=opts.autoOrbit
  if(opts.flyover===true)fly();else if(opts.flyover===false){flyStart=null;el('#flight-label').textContent='Trigger flyover'}
  cameraDirty=true;renderer.shadowMap.needsUpdate=true;render();return metrics()
}
Object.assign(window,{__setDioramaState:setState,__advanceSimulation:(dt:number)=>{manual=true;dt=Number.isFinite(dt)?Math.max(0,dt):0;time+=dt;render(dt);return metrics()},
  __setCameraPose:(pos:V,target:V)=>{manual=true;animation=null;camera.position.set(...pos);controls.target.set(...target);camera.zoom=1;offset(0,0);camera.updateProjectionMatrix();camera.lookAt(controls.target);camera.updateMatrixWorld();cameraUser=true;render()},__getDioramaMetrics:metrics})
function action(fn:()=>void){manual=false;fn();cameraDirty=true;render()}
const weatherNames:Climate[]=['rain','dusk','typhoon']
document.querySelectorAll<HTMLElement>('[data-climate]').forEach(b=>b.onclick=()=>action(()=>climate(b.dataset.climate as Climate)))
document.querySelectorAll<HTMLElement>('[data-mode]').forEach(b=>b.onclick=()=>action(()=>choose(b.dataset.mode as Mode,true)))
el('#fly').onclick=()=>action(fly)
el('#sound').onclick=async()=>{const enabled=await sound.toggle();sound.weather(weather);el('#sound').setAttribute('aria-pressed',String(enabled))}
el<HTMLInputElement>('#spread').oninput=(e)=>action(()=>{spread=desired=Number((e.target as HTMLInputElement).value)/100;renderer.shadowMap.needsUpdate=true})
controls.addEventListener('start',()=>{cameraUser=true;animation=null;manual=false});controls.addEventListener('change',()=>{cameraDirty=true})
window.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
  const k=e.key.toLowerCase()
  if(!['1','2','3','4',' ','m'].includes(k))return
  e.preventDefault()
  if(k==='m'){el('#sound').click();return}
  action(()=>{if(k==='3')climate(weatherNames[(weatherNames.indexOf(weather)+1)%3]);else if(k===' ')fly();else choose(k==='1'?'hero':k==='2'?'detail':'explode',true)})
})
const plan=el<SVGSVGElement>('#planmap')
plan.innerHTML='<g fill="#879587" fill-opacity=".18" stroke="#99ac9b" stroke-width=".7">'+towers.map(b=>'<rect x="'+(65+b.x*3.7-b.w*1.85)+'" y="'+(35+b.z*2.7-b.d*1.35)+'" width="'+(b.w*3.7-1.3)+'" height="'+(b.d*2.7-1.2)+'"/>').join('')+'</g><path d="M3 51 123 38" stroke="#deaa82" stroke-width="1.4" stroke-dasharray="4 2"/><path d="m135 19 2-9 3 9-3-2z" fill="#b2c0b2"/><text x="134" y="8" font-size="6" fill="#b2c0b2">N</text>'
window.addEventListener('resize',()=>{resize();render()})
resize();climate('rain');choose('hero',false);render()
let prev=performance.now()
function animate(now:number){
  const elapsed=Math.max(0,(now-prev)/1000);prev=now
  if(!manual&&!document.hidden){const dt=Math.min(.1,elapsed);time+=dt;render(dt);frames++;frameSeconds+=elapsed;if(frameSeconds>=.6){measuredFps=frames/frameSeconds;frameSeconds=0;frames=0}}
  requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
