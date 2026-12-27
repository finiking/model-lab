import * as T from 'three'
import {v,random,part,mesh,TAU} from './fabrication'
import type {buildEngine} from './engine'

const vertex=`
varying vec2 coord;
void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const noise=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
const plumeFragment=`
varying vec2 coord;uniform float clock;uniform float thermal;uniform float power;uniform float thrust;
${noise}
void main(){
 float y=1.-coord.y;float x=(coord.x-.5)*2.;
 float wave=noise2(vec2(y*22.-clock*2.1,x*12.+clock*.35));
 x+=.012*sin(21.*y+clock*2.)*y+.023*(wave-.5)*y;
 float envelope=mix(.90,.33,y)*(1.-.045*sin(5.*y));
 float r=abs(x)/max(envelope,.03);
 float cycle=y*(5.98+.033*sin(clock*1.7)+.45*(1.-thrust))+.012*sin(clock*3.+y*9.);
 float f=fract(cycle);
 float cone=abs(2.*f-1.);
 float surface=.48+.09*cos(cycle*6.28318);
 float turbulence=noise2(vec2(x*24.+sin(y*13.)*.47,y*18.-clock*3.7));
 // Integrate emissivity along a viewing ray through the jet's outer mixing layer.
 float column=0.;float fresnel=0.;
 for(int i=0;i<18;i++){
   float z=(float(i)+.5)/9.-1.;
   float radius=length(vec2(x,z))/max(envelope,.03);
   float density=exp(-radius*radius*3.9);
   column+=density;
   fresnel+=exp(-abs(radius-.69)/.12)*(1.-abs(z)/max(.005,length(vec2(x,z))));
 }
 float cloud=column/max(2.1,8.0*envelope)*(.66+.34*wave);

 float edge=exp(-abs(r-surface)/.145)*(.51+.49*turbulence);
 float shock=exp(-abs(r-(.06+.50*cone))/.065)*(1.-smoothstep(.63,.86,r));
 float interior=exp(-r*r*19.)*(.52+.48*cos(cycle*6.28318+3.14159));
 float node=exp(-abs(f-.5)/.051)*exp(-r*r*16.);
 float ring=exp(-abs(f-.045-.067*r*r)/.022)*exp(-r*r*6.);
 float sheath=exp(-abs(r-.82-.07*wave)/.12)*(.2+.8*noise2(vec2(x*49.,y*16.-clock*3.)));
 vec3 violet=vec3(.18,.18,.88)*cloud+vec3(.11,.30,.92)*edge+vec3(.39,.29,.81)*shock+vec3(.35,.59,.83)*interior+vec3(.92,.79,1.)*node+vec3(.33,.48,.93)*ring+vec3(.21,.063,.35)*sheath+vec3(.10,.06,.25)*fresnel*.08;
 vec3 heat=vec3(.50,.085,.012)*cloud+vec3(.51,.18,.02)*edge+vec3(.72,.28,.04)*shock+vec3(.66,.34,.08)*interior+vec3(1.,.83,.42)*node+vec3(.81,.35,.08)*ring+vec3(.31,.06,.014)*sheath;
 float fade=(1.-smoothstep(.83+.05*turbulence,1.,y))*smoothstep(-.001,.071,y);
 vec3 energy=mix(violet,heat,thermal)*(.77+.23*turbulence)*fade*power;
 vec3 emitted=1.-exp(-energy*1.55);
 float opacity=min(.94,max(emitted.r,max(emitted.g,emitted.b)));
 gl_FragColor=vec4(emitted/max(.001,opacity),opacity);

}
`
const heatFragment=`
varying vec2 coord;uniform float clock;uniform float thermal;
${noise}
void main(){float t=coord.y;
float a=noise2(vec2(coord.x*18.+sin(t*5.+clock)*.5,t*7.-clock*1.9));
float b=noise2(vec2(coord.x*36.,t*13.-clock*3.));
float glow=exp(-t*3.1)*.64+.12+.14*a+.08*b;
vec3 color=mix(vec3(.62,.145,.03),vec3(.98,.51,.09),glow);
gl_FragColor=vec4(color,glow*(.65+.12*thermal));
}
`
export function effects(scene:T.Scene,e:ReturnType<typeof buildEngine>){
 const uniforms={clock:{value:0},thermal:{value:0},power:{value:1},thrust:{value:1}}
 const plumeMat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:plumeFragment,uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 const plume=mesh(e.plumeRoot,new T.PlaneGeometry(2.75,2.78),plumeMat,[0,-1.285,0]);plume.renderOrder=3
 // In the open quadrant the visitor can see the gas leave the throat and enter the free jet.
 const innerJetM=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:`
 varying vec2 coord;uniform float clock;uniform float thermal;uniform float thrust;
 ${noise}
 void main(){float y=coord.y;float x=abs(coord.x*2.-1.);
 float width=mix(.83,.19,y);float u=x/max(.03,width);float n=noise2(vec2(coord.x*38.,y*8.-clock*3.));
 float a=exp(-u*u*3.3)*(.16+.12*n)+exp(-abs(u-.55-.07*n)/.15)*.14;
 vec3 col=mix(vec3(.38,.42,.95),vec3(.91,.35,.10),clamp(thermal+.70*y*y,0.,1.));
 gl_FragColor=vec4(col,a*thrust*(1.-smoothstep(.87,1.,y)));}`,
 uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 const innerJet=mesh(e.plumeRoot,new T.PlaneGeometry(2.70,1.72),innerJetM,[0,.85,.035]);innerJet.renderOrder=2
 const chamber=new T.LatheGeometry([[.05,.4],[.22,.47],[.46,.67],[.62,.75],[1.31,.75],[1.45,.71]].map(([y,r])=>new T.Vector2(r*.91-.006,y)),72,1.32,Math.PI*1.5)
 const glow=mesh(e.liner,chamber,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:heatFragment,uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 // Fine additive points mark the fluid inlets and disappear with the exploded interfaces.
 const dotsPer=22,total=e.flows.length*dotsPer,coords=new Float32Array(total*3),colors=new Float32Array(total*3)
 const dotGeometry=new T.BufferGeometry(),dotAttribute=new T.BufferAttribute(coords,3)
 for(let i=0;i<total;i++)new T.Color(e.flows[Math.floor(i/dotsPer)].color).toArray(colors,i*3)
 dotGeometry.setAttribute('position',dotAttribute);dotGeometry.setAttribute('color',new T.BufferAttribute(colors,3))
 const flowMat=new T.PointsMaterial({size:.043,vertexColors:true,transparent:true,opacity:.88,depthWrite:false})
 const particles=new T.Points(dotGeometry,flowMat);particles.frustumCulled=false;e.engine.add(particles)
 const flowUniforms={clock:{value:0}}
 const streamGroup=part(e.engine,'Chilldown circuit tracers')
 for(const flow of e.flows){
   const path=new T.CatmullRomCurve3(flow.curve.getPoints(50).map(pt=>pt.add(v(0,0,.091))))
   const g=new T.TubeGeometry(path,90,.018,7,false)
   mesh(streamGroup,g,new T.ShaderMaterial({
     vertexShader:vertex,uniforms:{clock:flowUniforms.clock,tint:{value:new T.Color(flow.color)}},
     fragmentShader:`varying vec2 coord;uniform vec3 tint;uniform float clock;void main(){
     float run=fract(coord.x*8.-clock*1.5);float tail=smoothstep(.23,.90,run);
     gl_FragColor=vec4(tint*(.72+tail*.58),.38+tail*.51);}`,
     transparent:true,depthWrite:false,blending:T.AdditiveBlending
   }))
 }
 const mistCount=116,mistPositions=new Float32Array(mistCount*3),seeds=Array.from({length:mistCount},()=>[random(),random(),random(),random()])
 const mistAttr=new T.BufferAttribute(mistPositions,3),mistG=new T.BufferGeometry();mistG.setAttribute('position',mistAttr)
 const ages=new Float32Array(mistCount),ageAttr=new T.BufferAttribute(ages,1)
 mistG.setAttribute('age',ageAttr)
 mistG.setAttribute('turn',new T.Float32BufferAttribute(seeds.map(a=>a[2]*23.),1))
 const mistM=new T.ShaderMaterial({
   uniforms:{size:{value:18},opacity:{value:.28}},
   vertexShader:`attribute float age;attribute float turn;varying float life;varying float seed;uniform float size;void main(){life=age;seed=turn;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*(.42+age*1.8);}`,
   fragmentShader:`varying float life;varying float seed;uniform float opacity;${noise} void main(){vec2 pt=gl_PointCoord-.5;float r=length(pt)*2.;float n=noise2(pt*6.+seed)+.45*noise2(pt*13.+seed);float a=(1.-smoothstep(.02,1.,r))*(.25+.72*n);gl_FragColor=vec4(.73,.86,.92,a*opacity*sin(life*3.14159));}`,
   transparent:true,depthWrite:false
 })
 const mist=new T.Points(mistG,mistM);mist.frustumCulled=false;e.engine.add(mist)
 const sparkCount=26,sparkPos=new Float32Array(sparkCount*3),sg=new T.BufferGeometry(),sa=new T.BufferAttribute(sparkPos,3)
 sg.setAttribute('position',sa);const sparks=new T.Points(sg,new T.PointsMaterial({color:0xb2b9ff,size:.014,transparent:true,opacity:.62,depthWrite:false}));sparks.frustumCulled=false;e.plumeRoot.add(sparks)
 const axes=part(scene,'Explosion reference axes')
 const dash=new T.LineDashedMaterial({color:0x73b2b7,dashSize:.09,gapSize:.10,transparent:true,opacity:.49,depthTest:false})
 for(const [a,b] of [[v(0,-3.4,0),v(0,4.9,0)],[v(-3.52,2.27,.14),v(3.52,2.27,.14)]]){
   const l=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),dash);l.computeLineDistances();axes.add(l)
 }
 return {update(t:number,mode:string,p:number,cam:T.Camera,boost:number,pixels:number,throttle:number){
   const cold=mode==='chilldown',thermal=mode==='thermal';streamGroup.visible=cold&&p<.08;flowUniforms.clock.value=t
   uniforms.clock.value=t;uniforms.thermal.value=thermal?1:0;uniforms.power.value=(.25+.75*throttle)*(1+boost*.16);uniforms.thrust.value=throttle
   const scale=(.13+.87*throttle)*(1+.043*boost),fade=1-p
   plume.visible=!cold&&p<.1;glow.visible=!cold&&p<.15;sparks.visible=plume.visible;innerJet.visible=plume.visible
   plume.scale.set(1+.035*boost,scale,1);plume.position.y=-1.198*scale+.012
   plume.rotation.y=Math.atan2(cam.position.x,cam.position.z)-e.joint.rotation.y
   innerJet.rotation.y=plume.rotation.y;mist.visible=p<.08;particles.visible=p<.08;axes.visible=p>.02
   mistM.uniforms.size.value=pixels*(cold? .52:.29);mistM.uniforms.opacity.value=cold?.20:.095
   flowMat.size=cold?.064:.038
   for(let j=0;j<e.flows.length;j++)for(let k=0;k<dotsPer;k++){
     const q=e.flows[j].curve.getPointAt(((k/dotsPer+t*(cold?.19:.29))%1+1)%1)
     q.z+=.108;q.toArray(coords,(j*dotsPer+k)*3)
   }
   dotAttribute.needsUpdate=true
   for(let i=0;i<mistCount;i++){
     const [a,b,c,d]=seeds[i],s=i%2?1:-1,u=((t*(.11+c*.09)+a)%1+1)%1
     ages[i]=u;mistPositions[i*3]=s*(1.66+(.24+.71*b)*u)+Math.sin(t*.7+i)*u*.14
     mistPositions[i*3+1]=3.02+.11*Math.sin(i)+(.22+.42*c)*Math.sin(u*3.1)-u*(cold?.74:.35)
     mistPositions[i*3+2]=-.26+(d-.5)*u*.71
   }
   mistAttr.needsUpdate=true;ageAttr.needsUpdate=true
   for(let i=0;i<sparkCount;i++){const u=((t*.47+seeds[i][0])%1+1)%1,a=seeds[i][1]*TAU,r=(.43+u*.34)*seeds[i][2];sparkPos[i*3]=Math.sin(a)*r;sparkPos[i*3+1]=-u*2.5;sparkPos[i*3+2]=Math.cos(a)*r}
   sa.needsUpdate=true;dash.opacity=.53*p;flowMat.opacity=(cold?.96:.65)*fade
 }}
}
