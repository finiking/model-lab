import * as T from 'three'

const common = /*glsl*/`
float hash(vec2 p) {
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p) {
 vec2 a=floor(p), f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float fb(vec2 p){
 mat2 m=mat2(1.66,1.21,-1.21,1.66);
 float v=.5*noise2(p);p=m*p+18.9;
 v+=.26*noise2(p);p=m*p+37.;
 v+=.14*noise2(p);p=m*p+51.3;
 v+=.065*noise2(p);p=m*p+3.5;
 return v+.035*noise2(p);
}
uniform float tm;
uniform float dusk;
uniform float rain;
`
export function createWorld(scene:T.Scene){
 const time={value:0},dusk={value:0},rain={value:0}
 const fog=new T.FogExp2(0x38446c,.00028)
 scene.fog=fog
 const env={tm:time,dusk,rain,air:{value:fog.color}}
 const skyMat=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,side:T.BackSide,uniforms:env,
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
  fragmentShader:common+/*glsl*/`
  uniform vec3 air;
  varying vec3 ray;
  vec3 stars(vec2 p,float cut){
   vec2 g=floor(p); float id=hash(g);
   vec2 offs=vec2(hash(g+1.47),hash(g+2.7))*.72+.14;
   float r=length(fract(p)-offs);
   float v=smoothstep(cut,1.,id)*(.8+.2*sin(tm*1.8+8247.*id));
   return (vec3(.37,.59,1.)+hash(g-5.3)*vec3(.81,.49,.08))*v*(exp(-r*r*880.)+exp(-r*28.)*.15);
  }
  void main(){
   vec3 d=normalize(ray+vec3(.00001));
   float h=max(d.y,0.);
   vec2 uv=d.xz/max(h+.04,.04);
   vec3 s=normalize(vec3(.443,.239,.871));
   vec3 sun=normalize(vec3(.979,.087,.228));
   float md=distance(d,s),sd=distance(d,sun);
   float c=fb(uv*.84+vec2(tm*.005,7.31));
   float w=fb((uv+vec2(.013*tm,0.))*vec2(2.3,5.3)+c*2.2);
   float cloud=smoothstep(.38,.86,c*.48+w*.52+rain*.22);
   vec3 night=mix(vec3(.0018,.004,.019),vec3(.024,.068,.207),exp(-h*5.1));
   night+=vec3(.092,.017,.063)*exp(-h*11.)*(.58+.42*sin(d.x*12.));
   night+=cloud*vec3(.022,.031,.068)*(.2+exp(-h*2.5));
   vec2 st=vec2(atan(d.z,d.x+.00001),asin(clamp(d.y,-1.,1.)));
   night+=(stars(st*102.,.91)*.8+stars(st*49.,.955)*1.7)*smoothstep(.04,.3,h)*(1.-cloud);
   night+=vec3(.14,.235,.4)*(.31*exp(-md*6.4)+.8*exp(-md*55.));
   float disc=1.-smoothstep(.0135,.0145,md);
   if(disc>0.){
    float stone=fb(d.xy*171.+2.7)*.54+fb(d.xy*440.)*.46;
    float shadow=1.-smoothstep(.37,.62,stone);
    float maria=.68+.53*smoothstep(.18,.91,stone)-.32*shadow;
    night+=disc*vec3(1.54,1.46,1.4)*maria*(1.-.6*cloud);
   }
   vec3 evening=mix(vec3(.068,.032,.245),vec3(.56,.069,.087),exp(-h*4.));
   evening=mix(evening,vec3(1.33,.29,.046),exp(-h*8.3));
   evening+=vec3(1.,.39,.053)*exp(-sd*5.9);
   evening=mix(evening,mix(vec3(.084,.022,.092),vec3(.48,.055,.061),exp(-h*4.)),smoothstep(.32,.79,c*.55+w*.45));
   evening+=vec3(.88,.13,.019)*exp(-abs(c*.55+w*.45-.49)*18.)*exp(-h*3.)*(.25+exp(-sd*3.));
   evening*=mix(.22,1.,exp(-h*2.2)*exp(-sd*2.1));
   evening+=vec3(5.,3.2,1.5)*(1.-smoothstep(.024,.025,sd));
   vec3 grey=mix(vec3(.007,.013,.032),vec3(.052,.086,.146),exp(-h*6.));
   grey+=vec3(.055,.069,.09)*cloud*(.32+exp(-h*4.));
   grey+=vec3(.092,.021,.075)*exp(-h*5.)*(.5+.5*sin(8.*d.x));
   vec3 col=mix(mix(night,evening,dusk),grey,rain);
   col=mix(air,col,smoothstep(-.015,.10,h));
   gl_FragColor=vec4(col,1.);
  }`
 })
 const sky=new T.Mesh(new T.SphereGeometry(1,36,16),skyMat)
 sky.frustumCulled=false;sky.renderOrder=-10000
 scene.add(sky)
 const reflection=new T.WebGLRenderTarget(960,540,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 const mirror=new T.PerspectiveCamera()
 const reflectedVP=new T.Matrix4()
 const lightCentre=new T.Vector3(), lightColors=new T.Color(), stage={value:0}
 const waterMat=new T.ShaderMaterial({
  uniforms:{...env,lightCentre:{value:lightCentre},tint:{value:lightColors},stage,reflection:{value:reflection.texture},reflectedVP:{value:reflectedVP}},
  vertexShader:/*glsl*/`
   varying vec3 pos;
   uniform float tm;
   void main(){
    pos=(modelMatrix*vec4(position,1.)).xyz;
    pos.y+=.09*sin(pos.x*.13+pos.z*.31+tm)+.038*cos(pos.z*.8-pos.x*.21-tm*1.5);
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:common+/*glsl*/`
   varying vec3 pos;
   uniform sampler2D reflection;
   uniform vec3 lightCentre,tint;
   uniform float stage;
   float streak(vec2 source,float breadth,float decay,float wobble){
    vec2 p=source-cameraPosition.xz;
    float d=max(.01,length(p));
    vec2 toward=p/max(.00001,d);
    vec2 ray=pos.xz-cameraPosition.xz;
    float x=dot(ray,vec2(toward.y,-toward.x));
    float f=dot(ray,toward);
    float s=max(.05,f/max(.00001,d));
    float y=d-f;
    return smoothstep(-20.,44.,y)*exp(-abs(y)*decay)*exp(-abs(x/max(.00001,breadth*s)+wobble)*1.5);
   }
   uniform mat4 reflectedVP;
   uniform vec3 air;
   vec3 ref(vec2 uv){return texture2D(reflection,clamp(uv,vec2(.002),vec2(.998))).rgb;}
   void main(){
    vec3 dir=cameraPosition-pos;
    float dist=max(length(dir),.01);dir*=1./max(.00001,dist);
    vec4 projected=reflectedVP*vec4(pos,1.);
    vec2 uv=.5+.5*projected.xy/max(projected.w,.001);
    vec2 g=pos.xz;
    vec2 side=normalize(vec2(.0001)+dir.xz);
    vec2 horiz=vec2(side.y,-side.x);
    vec2 p=vec2(dot(g,horiz),dot(g,side));
    float l=noise2(g*.036+vec2(.19,.097)*tm);
    vec2 screen=gl_FragCoord.xy;
    float a=noise2(p*vec2(.058,.27)+vec2(-.27*tm,.86*tm)+l*2.2);
    float b=noise2(p*vec2(.14,.62)-vec2(.51*tm,tm)+l*1.6);
    float c=noise2(p*vec2(.31,1.65)+tm+vec2(3.,7.));
    float fade=smoothstep(.78,2.9,length(fwidth(p)));
    vec2 wind=screen*vec2(.066,.51)+vec2(8.,-3.)+g*.003;
    float chop=noise2(wind*.53+vec2(.6,-1.6)*tm+l*2.5);
    float w=noise2(wind+chop*1.15-tm*vec2(.87,1.5));
    a=mix(a,chop,fade);b=mix(b,w,fade);c=mix(c,noise2(wind*1.75+tm),fade);
    float v=(a*.51+b*.31+c*.18-.5);
    float r=(1.+.55*rain)*clamp(1.18-dist*.00038,.48,1.);
    vec2 duv=vec2((c*.65+l*.35-.5)*.021,v*.224)*r;
    vec2 center=uv+duv;
    vec2 stretch=vec2(.00045,.009)*r;
    vec3 mir=ref(center)*.33;
    mir+=(ref(center+stretch)+ref(center-stretch))*.174;
    mir+=(ref(center+stretch*2.2)+ref(center-stretch*2.2))*.113;
    mir+=ref(uv+.32*duv)*.096;
    float fres=pow(max(1.-abs(dir.y),1e-5),2.);
    vec3 body=mix(vec3(.001,.011,.032),vec3(.068,.019,.029),dusk);
    vec3 col=body*(.56+l*.8)+mir*(.36+.27*fres)*vec3(.83,.94,1.)*(.67+.67*c);
    float shimmer=(.075+.28*c+smoothstep(.02,.235,v)*.79)*(.4+.6*l);
    float wok=(b-.5)*.74+(c-.5)*.4;
    float height=clamp(1.-cameraPosition.y*.00093,.19,1.);
    float tower=streak(vec2(0.),47.,.00165,wok);
    vec3 baseLight=mix(vec3(1.,.021,.28),vec3(.205,.09,.79),smoothstep(.1,.8,sin(dist*.035+tm*1.9)));
    vec3 vermilion=mix(vec3(1.,.012,.004),vec3(1.,.46,.042),smoothstep(.2,.8,sin(dist*.047+tm*1.6)));
    vec3 splash=mix(baseLight,vermilion,stage)*tower*2.3*height;
    splash+=vec3(1.,.55,.18)*streak(vec2(830.,-520.),52.,.002,wok)*1.55;
    splash+=vec3(1.,.57,.2)*streak(vec2(340.,-1480.),80.,.0014,wok);
    splash+=vec3(.13,.56,1.)*streak(vec2(-340.,-1410.),84.,.00135,wok);
    splash+=tint*streak(lightCentre.xz,105.,.0023,wok)*.71;
    col+=splash*shimmer*height;
    col+=vec3(.052,.094,.168)*smoothstep(.16,.35,v)*(.32+fres);
    col+=vec3(.17,.21,.26)*smoothstep(.3,.44,v)*(.36+rain);
    col+=vec3(1.,.4,.067)*dusk*exp(-10.*length(side+vec2(.95,.32)))*(.25+max(v,0.)*5.);
    col=mix(col,air,1.-exp(-dist*dist*(.000000041+rain*.00000013)));
    gl_FragColor=vec4(col,1.);
   }`
 })
 const water=new T.Mesh(new T.PlaneGeometry(24000,923,480,88),waterMat)
 water.rotation.x=-Math.PI*.5;water.position.z=-560
 scene.add(water)
 // Strata at two banks and around the mast. The separate translucent
 // volumes let nearby hulls and bridge cables cut through the river fog.
 const banksOfMist=new T.Group()
 const steamMat=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,
  uniforms:env,
  vertexShader:`varying vec2 v;
   varying vec3 w;
   void main(){
    v=uv;
    w=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
   }`,
  fragmentShader:common+`
   varying vec2 v;varying vec3 w;
   void main(){
    float alt=step(250.,w.y);
    vec2 uv=vec2(.0034*w.x+.001*w.z,w.y*.016);
    float ridges=fb(uv+vec2(.043*tm,0.));
    float wisps=fb(3.*uv+.57*ridges-vec2(tm*.05,tm*.005));
    float h=v.y+.41*(ridges-.5);
    float density=exp(-16.*(h-.5)*(h-.5))*smoothstep(.21,.73,ridges*.68+wisps*.32);
    float veil=smoothstep(.0,.17,v.y)*(1.-smoothstep(.78,1.,v.y))*smoothstep(0.,.2,v.x)*(1.-smoothstep(.8,1.,v.x));
    vec3 colour=mix(vec3(.174,.26,.37),vec3(.33,.159,.223),exp(-.0035*abs(w.x)));
    gl_FragColor=vec4(colour,density*veil*(.365-.115*alt));
   }`
 })
 for(const [z,y,w,h] of [[-160,25,5400,138],[-543,24,3800,96],[-949,19,5100,155],[-65,517,860,133]]){
  const veil=new T.Mesh(new T.PlaneGeometry(w,h),steamMat)
  veil.position.set(0,y,z)
  veil.renderOrder=3;banksOfMist.add(veil)
 }
 scene.add(banksOfMist)
 const fill=new T.HemisphereLight(0xa9c6ff,0x59446a,.75)
 const key=new T.DirectionalLight(0xffd4b1,1.15)
 key.position.set(550,410,-700);scene.add(key,fill)
 const target=new T.Vector3()
 function reflect(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
  mirror.copy(camera)
  mirror.position.y*=-1
  camera.getWorldDirection(target);target.y*=-1
  mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1
  mirror.lookAt(target.add(mirror.position))
  mirror.updateMatrixWorld()
  reflectedVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  water.visible=false
  renderer.setRenderTarget(reflection);renderer.render(scene,mirror)
  water.visible=true
 }
 function update(t:number,m:number){
  banksOfMist.visible=m===2
  time.value=t;dusk.value=+(m===1);rain.value=+(m===2)
  fog.color.set([0x364776,0xd76e57,0x536585][m])
  fog.density=[.000275,.00036,.00068][m]
  fill.intensity=[.64,1.3,.73][m];key.intensity=[.88,2.1,.54][m]
  key.color.set([0xc0d7ff,0xff9553,0xa5c1f4][m])
 }
 function resize(w:number,h:number){reflection.setSize(Math.ceil(w*.64),Math.ceil(h*.64))}
 function spill(center:T.Vector3,phase:number){
  lightCentre.copy(center)
  const k=T.MathUtils.smoothstep(phase,.4,.51)*(1-T.MathUtils.smoothstep(phase,.74,.82))
  stage.value=k
  lightColors.setRGB(.97,.032+.18*k,.021+.049*k)
  if(phase<.19)lightColors.lerp(new T.Color(.08,.51,.87),1-T.MathUtils.smoothstep(phase,.085,.19))
  if(phase>.76)lightColors.lerp(new T.Color(1,.22,.27),T.MathUtils.smoothstep(phase,.76,.87))
  lightColors.multiplyScalar(T.MathUtils.smoothstep(phase,0,.12)*(1-T.MathUtils.smoothstep(phase,.93,1)))
 }
 return {reflect,update,resize,spill}
}
