import * as T from 'three'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {V,random} from './craft'

function noiseVolume(){
 const n=64,data=new Uint8Array(n*n*n*2),r=random(77365),lattice=Float32Array.from({length:n**3},()=>r())
 const sample=(x:number,y:number,z:number,period:number)=>{
   x=x*period/n;y=y*period/n;z=z*period/n
   const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),smooth=(f:number)=>f*f*(3-2*f),sx=smooth(x-i),sy=smooth(y-j),sz=smooth(z-k)
   const at=(a:number,b:number,c:number)=>lattice[((a%period)*313+(b%period)*4271+(c%period)*16291)%lattice.length]
   const l=T.MathUtils.lerp
   return l(l(l(at(i,j,k),at(i+1,j,k),sx),l(at(i,j+1,k),at(i+1,j+1,k),sx),sy),l(l(at(i,j,k+1),at(i+1,j,k+1),sx),l(at(i,j+1,k+1),at(i+1,j+1,k+1),sx),sy),sz)
 }
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=2*(x+n*(y+n*z));data[i]=255*(.55*sample(x,y,z,4)+.28*sample(x,y,z,8)+.13*sample(x,y,z,16)+.04*sample(x,y,z,32));data[i+1]=255*sample(x,y,z,8)}
 const t=new T.Data3DTexture(data,n,n,n);t.format=T.RGFormat;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t
}
const fullscreen='varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const noiseGL=`
float hash(vec2 p){return fract(sin(mod(dot(p,vec2(127.1,311.7)),637.13))*4375.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.55,f=0.;for(int i=0;i<5;i++){f+=a*noise2(p);p=mat2(1.68,-1.03,1.03,1.68)*p+vec2(8.62,3.71);a*=.49;}return f;}
`
export function atmosphere(scene:T.Scene,depth:T.DepthTexture,beauty:T.Texture){
 const params={uTime:{value:0},uMood:{value:new T.Vector3(1,0,0)},uSun:{value:V(-.14,.118,-.99).normalize()},uPulse:{value:0}}
 const sky=new T.Mesh(new T.SphereGeometry(550,42,22),new T.ShaderMaterial({uniforms:params,side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 vDir;uniform float uTime;uniform vec3 uMood,uSun;
 ${noiseGL}
 void main(){vec3 d=normalize(vDir);float y=d.y,ang=atan(d.x,d.z);float h=clamp(y*1.55,0.,1.);float sd=length(d-uSun);
 vec3 dawn=mix(vec3(1.30,.344,.100),vec3(.060,.074,.151),pow(clamp(y*4.2,0.,1.),.69));dawn+=vec3(.85,.29,.064)*exp(-sd*4.1);
 vec3 night=mix(vec3(.082,.121,.196),vec3(.009,.017,.065),pow(h,.53));
 vec3 ink=mix(vec3(.62,.70,.65),vec3(.15,.29,.33),pow(h,.64));
 vec3 sky=dawn*uMood.x+night*uMood.y+ink*uMood.z;
 vec2 plane=d.xz/(max(.0,y)+.125);float streak=fb(plane*vec2(1.13,4.2)+vec2(uTime*.002,2.6));
 float streak2=fb(plane*vec2(2.6,8.4)-vec2(.3,uTime*.002));
 float vapour=smoothstep(.35,.72,.72*streak+.28*streak2)*smoothstep(-.02,.09,y);
 vec3 highCloud=mix(vec3(.213,.068,.115),vec3(1.47,.452,.199),clamp(.27+.62*exp(-sd*2.4)+.42*streak2,0.,1.));
 sky=mix(sky,highCloud*uMood.x+vec3(.065,.093,.16)*uMood.y+vec3(.61,.68,.63)*uMood.z,vapour*(.83-.46*uMood.y));
 // Distant layered peaks are evaluated by azimuth, surrounding every camera.
 for(int k=0;k<4;k++){float j=float(k),a=ang*vec2(5.,7.).x+j*13.;float range=-.009+(3.-j)*.006;
 vec2 horizon=normalize(d.xz+vec2(.00001,.0));float massif=fb(horizon*8.3+vec2(20.+j,8.*j));float ridge=range+.093*massif+.028*fb(horizon*29.+j*3.4)-.014*j;
 float m=(1.-smoothstep(ridge-.003,ridge+.001,y));vec3 col=mix(vec3(.86,.403,.276),vec3(.256,.237,.282),j/3.)*uMood.x+mix(vec3(.083,.124,.189),vec3(.042,.073,.104),j/3.)*uMood.y+mix(vec3(.48,.60,.56),vec3(.238,.342,.337),j/3.)*uMood.z;float dr=fb(horizon*42.+vec2(y*4.8,10.*j));col*=.85+.27*dr;col+=vec3(.17,.073,.034)*uMood.x*(1.-smoothstep(-.04,ridge,y));sky=mix(sky,col,m*(.56+.10*j));}
 float sun=(1.-smoothstep(.025,.028,sd));float glare=exp(-sd*22.)+.25*exp(-sd*6.3);
 sky+=vec3(1.,.59,.23)*(sun*4.1+glare*.85)*uMood.x;
 vec3 moonDir=normalize(vec3(-.14,.148,-1.));float moonDist=length(d-moonDir);sky+=vec3(.75,.99,1.38)*((1.-smoothstep(.018,.020,moonDist))*1.65+.12*exp(-moonDist*12.))*uMood.y;
 vec2 st=vec2(ang,y)*435.;float star=step(.989,hash(floor(st)))*pow(max(0.,1.-length(fract(st)-.5)*2.),3.);
 vec2 st2=vec2(ang,y)*168.;float star2=step(.977,hash(floor(st2)+31.))*exp(-31.*dot(fract(st2)-.5,fract(st2)-.5));float galaxy=pow(max(0.,1.-abs(y-.21-.13*sin(ang*2.3)) * 5.),3.)*fb(d.xz*18.+y*11.);
 sky+=(vec3(1.35,1.44,1.7)*star+vec3(.63,.76,1.12)*star2+vec3(.042,.033,.071)*galaxy)*uMood.y*smoothstep(.025,.115,y);gl_FragColor=vec4(sky,1.);}`
 }))
 sky.renderOrder=-100;scene.add(sky)
 const uniforms={...params,tDepth:{value:depth},tScene:{value:beauty},volume:{value:noiseVolume()},invProjection:{value:new T.Matrix4()},camWorld:{value:new T.Matrix4()},eye:{value:V()},nearFar:{value:new T.Vector2(.2,680)}}
 const clouds=new ShaderPass(new T.ShaderMaterial({uniforms,vertexShader:fullscreen,fragmentShader:`
 precision highp sampler3D;
 varying vec2 vUv;uniform sampler2D tDepth,tScene;uniform sampler3D volume;uniform mat4 invProjection,camWorld;uniform vec3 eye,uSun,uMood;uniform vec2 nearFar;uniform float uTime,uPulse;
 float noise3(vec3 p){return texture(volume,p).r;}
 float field(vec3 p){
 vec3 q=(p+vec3(uTime*.36,0.,uTime*.16))*.0094;
 float large=noise3(q*vec3(.78,1.34,.92));float medium=noise3(q*2.74+vec3(.41,.12,.68));
 float detail=texture(volume,q*7.4+medium*.16).g;
 float hill=-6.8+19.5*(large-.47)+7.4*(medium-.48)+2.2*(detail-.5);
 float main=clamp((hill-p.y)*.30,0.,1.);
 float veil=clamp(1.-abs(p.y-(hill+3.9))*.65,0.,1.)*smoothstep(.51,.72,medium)*.15;
 return main*(.52+.4*medium)+veil;
 }
 void main(){
 vec3 src=texture2D(tScene,vUv).rgb;float depth=texture2D(tDepth,vUv).r;
 vec4 vp=invProjection*vec4(vUv*2.-1.,1.,1.);vec3 localDir=normalize(vp.xyz/vp.w),rd=normalize(mat3(camWorld)*localDir);
 float nd=depth*2.-1.;float viewD=2.*nearFar.x*nearFar.y/(nearFar.y+nearFar.x-nd*(nearFar.y-nearFar.x));
 float end=min(390.,viewD/max(.001,-localDir.z));
 float vy=abs(rd.y)<.0001?(rd.y<0.?-.0001:.0001):rd.y;
 float h1=(5.4-eye.y)/vy,h2=(-22.-eye.y)/vy;
 float begin=max(0.,min(h1,h2));end=min(end,max(h1,h2));
 if(end>begin){float stepSize=(end-begin)/36.;float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float trans=1.;vec3 accum=vec3(0.);float lightAngle=pow(max(0.,dot(rd,uSun)),5.);
 vec3 shadow=vec3(.128,.141,.193)*uMood.x+vec3(.038,.073,.14)*uMood.y+vec3(.24,.349,.349)*uMood.z;
 vec3 lit=(vec3(.96,.624,.432)+vec3(.40,.19,.028)*lightAngle)*uMood.x+vec3(.35,.47,.65)*uMood.y+vec3(.83,.89,.80)*uMood.z;
 for(int i=0;i<36;i++){float along=begin+(float(i)+jitter)*stepSize;vec3 p=eye+rd*along;float den=field(p);
 if(den>.008){vec3 sunDir=normalize(vec3(uSun.x,.49,uSun.z));float block=field(p+sunDir*3.4)*.77+field(p+sunDir*8.9)*.51;
 float brightness=clamp(exp(-block*3.2)*.88+.075+(p.y+6.)*.011,0.,1.);
 vec3 col=mix(shadow,lit,brightness);vec3 haze=vec3(.85,.478,.34)*uMood.x+vec3(.092,.151,.241)*uMood.y+vec3(.55,.66,.60)*uMood.z;col=mix(col,haze,.52*smoothstep(92.,351.,along));float shaft=.5+.5*sin(atan(p.x,p.z)*24.+along*.008);col+=vec3(.9,.51,.13)*pow(shaft,8.)*uPulse*.31;
 float a=1.-exp(-den*stepSize*.425);accum+=trans*col*a;trans*=1.-a;if(trans<.014)break;}}
 src=src*trans+accum;}
 gl_FragColor=vec4(src,1.);}`}))
 return {sky,clouds,params,uniforms}
}
export function finishingPass(){return new ShaderPass({uniforms:{tDiffuse:{value:null},uMood:{value:V(1,0,0)},strength:{value:0}},vertexShader:fullscreen,
 fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec3 uMood;uniform float strength;
 void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec2 q=vUv-.5;float vign=1.-.26*smoothstep(.2,.74,length(q*vec2(.98,1.09)));
 float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 float luma=dot(c,vec3(.2126,.7152,.0722));float line=clamp(length(vec2(dFdx(luma),dFdy(luma)))*2.4,0.,.46);
 float gilded=smoothstep(.05,.25,c.r-c.b);vec3 mineral=vec3(luma)*vec3(.89,1.025,1.005);mineral=mix(mineral,c,.28+.65*gilded);mineral*=1.-line*.51;c=mix(c,mineral,uMood.z*.83);
 c*=vign;c+=grain*.004*min(1.,dot(c,vec3(.4))+.17);float distanceToSun=length((vUv-vec2(.68,.56))*vec2(1.5,1.));c+=vec3(.013,.006,.001)*exp(-distanceToSun*4.)*(uMood.x+strength);gl_FragColor=vec4(max(c,vec3(0.)),1.);}`})}
