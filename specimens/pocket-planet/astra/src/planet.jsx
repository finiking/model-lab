import React,{useLayoutEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useThree,useFrame} from '@react-three/fiber';
import {EffectComposer,Bloom} from '@react-three/postprocessing';
import {T,v,TAU,group,mesh,ball,ring,round,rand,mat,unlit,environment,light,clamp,mix,canvasTexture} from './common';
import {heightAt,seaRadius,instrument,biomes,forests,stars} from './planet-geo';
import {railway,settlements,clouds,oceanVertex,oceanFrag,polar} from './planet-life';
const stage=document.querySelector('#stage');
function createWorld({scene,gl,camera},composer){
 environment(gl,scene);scene.fog=new T.FogExp2('#0b201f',.042);
 const back=canvasTexture(512,512,(c,w,h)=>{const grad=c.createRadialGradient(w*.46,h*.41,8,w*.48,h*.45,370);grad.addColorStop(0,'#24403b');grad.addColorStop(.48,'#102924');grad.addColorStop(1,'#040e12');c.fillStyle=grad;c.fillRect(0,0,w,h);});scene.background=back;
 stars(scene);const hemi=new T.HemisphereLight('#fff1cf','#24423d',1.70);scene.add(hemi);
 const sun=light(scene,'#fff0c5',2.65,-3,5.5,4),rim=light(scene,'#6ebbcb',1.7,4,2,-3);
 const artifact=group(scene);const brass=instrument(artifact);
 const world=group(artifact);const {terrain}=biomes(world);
 const trees=forests(world),lamps=settlements(world),train=railway(world),mist=clouds(world);
 const geom=new T.IcosahedronGeometry(1.6,46),shore=[];for(let i=0;i<geom.attributes.position.count;i++)shore.push(heightAt(v().fromBufferAttribute(geom.attributes.position,i).normalize()));
 geom.setAttribute('shore',new T.Float32BufferAttribute(shore,1));
 const impact=v(0,.3,.95).normalize(),uniforms={t:{value:0},age:{value:-1},ice:{value:0},night:{value:0},impact:{value:impact}};
 const sea=mesh(world,geom,new T.ShaderMaterial({uniforms,vertexShader:oceanVertex,fragmentShader:oceanFrag}));
 const auroras=[polar(world,1),polar(world,-1)];
 const floorMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 xy;void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 xy;void main(){float r=length(xy);float pool=exp(-.18*r*r);float line=exp(-170.*abs(r-2.30))+.53*exp(-160.*abs(r-2.37))+.45*exp(-110.*abs(r-4.4));float marks=step(.85,cos(atan(xy.y,xy.x)*120.))*(1.-smoothstep(.012,.044,abs(r-2.36)));vec3 col=mix(vec3(.021,.052,.049),vec3(.103,.136,.103),pool)+vec3(.22,.17,.086)*(line+marks*.7);gl_FragColor=vec4(col,1.-smoothstep(4.,11.,r));}'});
 const baseFloor=mesh(scene,new T.CircleGeometry(14,120),floorMat,0,-3.27,0);baseFloor.rotation.x=-Math.PI/2;
 const shadow=canvasTexture(256,256,(c,w,h)=>{const g=c.createRadialGradient(128,128,15,128,128,126);g.addColorStop(0,'#000000d0');g.addColorStop(.62,'#00000088');g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,w,h);});
 const pad=mesh(scene,new T.PlaneGeometry(5.35,5.35),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}),0,-3.257,0);pad.rotation.x=-Math.PI/2;
 const fire=unlit('#ff9d45'),bright=unlit('#ffecd0');fire.color.multiplyScalar(2.2);bright.color.multiplyScalar(2.2);
 const meteor=group(world);ball(meteor,.076,bright,0,0,0,[1,1,1],1);
 for(let i=1;i<9;i++)ball(meteor,.077*(1-i/10),i<3?bright:fire,i*.033,i*.075,i*.029,[.81,1.68,.81],0);
 const crater=group(world),scar=mat('#4d3128',.36,.89),lava=mat('#ff8b39',.10,.6,{emissive:'#ff5726',emissiveIntensity:3});
 const profile=[[0,0],[.064,.012],[.107,.033],[.134,.061],[.157,.050],[.193,.012],[.215,-.012]];
 const pp=[],cc=[];for(let k=0;k<profile.length-1;k++)for(let i=0;i<52;i++){
 const vertex=(seg,row)=>{let a=seg/52*TAU,r=profile[row][0]*(1+.07*Math.sin(a*7)+.04*Math.cos(a*11));return [Math.cos(a)*r,profile[row][1]+.006*Math.sin(a*8)*r*6,Math.sin(a)*r];};
 const cv=new T.Color(k===2||k===3?'#ff9b3e':k===0?'#f66c29':k===1?'#9c4b28':'#493b32');
 [vertex(i,k),vertex(i,k+1),vertex(i+1,k),vertex(i+1,k),vertex(i,k+1),vertex(i+1,k+1)].forEach(a=>{pp.push(...a);cc.push(cv.r,cv.g,cv.b);});}
 const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(pp,3));cg.setAttribute('color',new T.Float32BufferAttribute(cc,3));cg.computeVertexNormals();mesh(crater,cg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));crater.visible=meteor.visible=false;
 const burst=group(world),sparks=[],rnd=rand(14);for(let i=0;i<36;i++){const p=ball(burst,.012+rnd()*.016,i%4===0?bright:fire,0,0,0,[1,1.2,1],0);sparks.push([p,v((rnd()-.5)*1.16,.35+rnd()*.8,(rnd()-.5)*1.16)]);}
 let last=0,manual=false,time=0,rot=-.48,pitch=.05,radius=9.45,trainAngle=.28,night=0,ice=0,bloom=0,targetNight=0,targetIce=0,targetBloom=0,strike=-100,impacts=0;
 const sunColor=new T.Color('#ffebc7'),moonColor=new T.Color('#91c7ff');
 const stateLine=document.querySelector('#state'),dial=document.querySelector('#dial');
 function action(type,where){
 if(type==='spring'){targetBloom=1;targetIce=0;stateLine.textContent='春林萌发';}
 if(type==='ice'){targetIce=targetIce>.5?0:1;stateLine.textContent=targetIce?'两极极光 · 海面结冰':'冰层消融';}
 if(type==='night'){targetNight=1-targetNight;dial.value=String(Math.round(targetNight*100));stateLine.textContent=targetNight>.5?'夜航灯点亮':'晨光渐起';}
 if(type==='meteor'){strike=time;impacts++;if(where)impact.copy(where).normalize();else{world.updateWorldMatrix(true,false);const front=v(.16,.23,1).normalize().applyQuaternion(camera.quaternion);impact.copy(front).applyQuaternion(world.getWorldQuaternion(new T.Quaternion()).invert()).normalize();}
 crater.position.copy(impact).multiplyScalar(seaRadius+Math.max(.007,heightAt(impact))+.005);crater.quaternion.setFromUnitVectors(v(0,1,0),impact);burst.position.copy(crater.position);burst.quaternion.copy(crater.quaternion);crater.visible=false;stateLine.textContent='陨石入轨';}
 document.querySelectorAll('[data-act]').forEach(b=>b.setAttribute('aria-pressed',String(({ice:targetIce>.5,night:targetNight>.5,spring:targetBloom>.5,meteor:type==='meteor'})[b.dataset.act])));}
 document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>action(b.dataset.act));
 dial.oninput=()=>{targetNight=Number(dial.value)/100;document.querySelector('[data-act=night]').setAttribute('aria-pressed',String(targetNight>.5));};
 addEventListener('keydown',e=>{const act=['spring','meteor','ice','night'][Number(e.key)-1];if(act)action(act);});
 const canvas=gl.domElement;let hold=null;const ray=new T.Raycaster();
 canvas.addEventListener('pointerdown',e=>{hold={x:e.clientX,y:e.clientY,fromX:e.clientX,fromY:e.clientY};canvas.setPointerCapture?.(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!hold)return;rot+=(e.clientX-hold.x)*.007;pitch=clamp(pitch+(e.clientY-hold.y)*.006,-.85,.85);hold.x=e.clientX;hold.y=e.clientY;});
 canvas.addEventListener('pointercancel',()=>hold=null);
 canvas.addEventListener('pointerup',e=>{if(!hold)return;const click=Math.hypot(e.clientX-hold.fromX,e.clientY-hold.fromY)<5;hold=null;if(!click)return;
 const b=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
 const hit=ray.intersectObjects([terrain,sea],false)[0];if(hit)action('meteor',world.worldToLocal(hit.point.clone()));});
 canvas.addEventListener('wheel',e=>{radius=clamp(radius+e.deltaY*.006,7.55,12.2);e.preventDefault();},{passive:false});
 function step(t,dt){
 time=t;const ease=(s)=>1-Math.exp(-Math.min(dt,.4)*s);night=mix(night,targetNight,ease(2.6));ice=mix(ice,targetIce,ease(2.1));bloom=mix(bloom,targetBloom,ease(1.25));
 trees.apply(bloom);trainAngle+=dt*(.21+.36*bloom);train.update(trainAngle,t);
 world.rotation.set(pitch,rot+t*.046,-.07,'YXZ');mist.rotation.y=t*.035;brass.meridian.rotation.y=.22+.16*Math.sin(t*.17);brass.horizontal.rotation.y=t*.075;
 camera.position.set(0,radius*.202,radius);camera.lookAt(0,-.37,0);
 sun.color.copy(sunColor).lerp(moonColor,night);sun.intensity=mix(2.65,.36,night);hemi.intensity=mix(1.3,.18,night);scene.environmentIntensity=mix(.47,.15,night);rim.intensity=mix(1.72,1.13,night);lamps.emissiveIntensity=.26+night*3.5;
 const age=t-strike,arrive=.98,hitAge=age-arrive;uniforms.t.value=t;uniforms.ice.value=ice;uniforms.night.value=night;uniforms.age.value=hitAge>=0&&hitAge<4.2?hitAge:-1;
 auroras.forEach(u=>{u.t.value=t;u.on.value=ice;});
 if(impacts){meteor.visible=age>=0&&age<arrive;crater.visible=hitAge>=0;burst.visible=hitAge>=0&&hitAge<1.55;
 if(meteor.visible){const a=1-age/arrive;meteor.position.copy(crater.position).addScaledVector(impact,1.9*a).add(v(a*.87,a*.96,a*.40));}
 if(crater.visible)crater.scale.setScalar(Math.min(1,hitAge*6+.06));if(burst.visible)sparks.forEach(([p,vel])=>{p.position.copy(vel).multiplyScalar(hitAge);p.position.y-=hitAge*hitAge*.52;p.scale.setScalar(Math.max(.025,1-hitAge/1.55));});
 }else burst.visible=false;
 }
 function snap(){return {time,night,ice,bloom,trees:Math.round(210+(trees.total-210)*bloom),trainAngle,impacts,impact:impact.toArray(),crater:crater.visible,waveAge:uniforms.age.value,aurora:auroras[0].on.value,rotation:rot,pitch,zoom:radius};}
 function draw(){if(composer.current)composer.current.render(1/60);else gl.render(scene,camera);}
 window.workbench={step(t){manual=true;step(t,Math.max(0,t-last));last=t;draw();return snap();},action,snap,canvas,manual(){manual=true;}};
 step(0,0);return dt=>{if(manual)return;last+=Math.min(dt,.09);step(last,Math.min(dt,.09));};
}
function Exhibit(){const three=useThree(),composer=useRef(null),live=useRef(null);useLayoutEffect(()=>{live.current=createWorld(three,composer);},[]);useFrame((_,dt)=>live.current?.(dt));return <EffectComposer ref={composer} multisampling={0}><Bloom intensity={.52} luminanceThreshold={.96} mipmapBlur radius={.42}/></EffectComposer>;}
createRoot(stage).render(<Canvas dpr={1} gl={{antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'}} camera={{fov:43,near:.05,far:80,position:[0,1.9,9.45]}}><Exhibit/></Canvas>);
