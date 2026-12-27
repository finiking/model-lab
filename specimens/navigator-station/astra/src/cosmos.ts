import * as T from 'three';
import { V,TAU } from './hardware';
import { randomSequence } from './materials';
import { makeCoastAtlas } from './earth';

export type Weather='jupiter'|'earth'|'flare';
const glslNoise=`
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  float fb(vec2 p){float v=0.,a=.51;for(int i=0;i<5;i++){v+=a*noise2(p);p=mat2(1.78,1.01,-1.01,1.78)*p+vec2(17.7,12.9);a*=.49;}return v;}
  float spow(float v,float p){return pow(max(v,1.e-5),p);}
  mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
`;
const sphereVert=`
  varying vec3 N;varying vec3 wN;varying vec3 eye;varying vec3 localEye;varying vec2 texcoord;
  void main(){N=normalize(normal);wN=normalize(mat3(modelMatrix)*normal);
    vec4 w=modelMatrix*vec4(position,1.0);eye=cameraPosition-w.xyz;localEye=vec3(dot(eye,modelMatrix[0].xyz),dot(eye,modelMatrix[1].xyz),dot(eye,modelMatrix[2].xyz));texcoord=uv;
    gl_Position=projectionMatrix*viewMatrix*w;}
`;
function bake(renderer:T.WebGLRenderer,code:string,w=2048,h=1024,uniforms:Record<string,T.IUniform>={}){
  const rt=new T.WebGLRenderTarget(w,h,{type:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,depthBuffer:false,stencilBuffer:false});
  rt.texture.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const scene=new T.Scene(),camera=new T.Camera();
  const mat=new T.ShaderMaterial({uniforms,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;'+glslNoise+code,depthWrite:false,depthTest:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat);mesh.frustumCulled=false;scene.add(mesh);
  const old=renderer.getRenderTarget();renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(old);mesh.geometry.dispose();mat.dispose();return rt.texture;
}
const jovianPaint=`
  vec2 swirl(vec2 p,vec2 c,vec2 radius,float twist){vec2 d=(p-c)/max(radius,vec2(.001));float a=twist*exp(-dot(d,d)*1.62);return p+(rot(a)*d-d)*radius;}
  float band(float p,float c,float w){float d=(p-c)/max(w,.0001);return exp(-d*d*1.24);}
  void main(){
    vec2 p=(v-.5)*vec2(6.2831853,3.14159265),s=p;
    s=swirl(s,vec2(-.92,.27),vec2(.26,.110),4.1);
    s=swirl(s,vec2(-.40,.38),vec2(.21,.075),-3.8);
    s=swirl(s,vec2(.14,.19),vec2(.26,.082),4.5);
    s=swirl(s,vec2(-1.22,-.16),vec2(.21,.095),-4.);
    s=swirl(s,vec2(-.79,-.42),vec2(.18,.071),3.8);
    s=swirl(s,vec2(.21,-.40),vec2(.24,.074),-4.2);
    s=swirl(s,vec2(.87,-.24),vec2(.33,.08),3.5);
    s=swirl(s,vec2(-.16,.71),vec2(.23,.064),4.5);
    vec2 gcent=vec2(-.59,-.20),grad=vec2(.265,.094),gd=(p-gcent)/grad;
    s=swirl(s,gcent,grad*1.19,5.7);
    // Alternating zonal jets advect fine cloud tracers into folded shear layers.
    vec2 dye=s;
    for(int k=0;k<6;k++){
      float h=float(k);
      dye.x+=.040*sin(dye.y*37.+dye.x*.8+h*.54)+.012*sin(dye.y*83.-dye.x*3.);
      dye.y+=.012*sin(dye.x*9.8+dye.y*18.+h*.28)+.0054*cos(dye.x*27.-dye.y*15.);
    }
    vec2 q=vec2(fb(s*vec2(2.7,6.5)+8.),fb(s*vec2(3.1,5.7)-21.));
    vec2 adv=s+vec2((q.y-.5)*.39,(q.x-.5)*.16);
    float fine=fb(adv*vec2(12.,33.)+q*3.4);
    float thread=fb(dye*vec2(34.,195.)+q*6.7);
    float streaks=fb(dye*vec2(52.,315.)+vec2(fine,thread)*4.7);
    float crest=1.-abs(2.*fb(dye*vec2(14.,79.)+q*7.2)-1.);
    float micro=.5+.5*sin(dye.y*590.+9.2*thread+3.8*fine);
    float smallStorms=fb(rot(.16)*dye*vec2(51.,144.)+q*4.2);
    float la=adv.y+.034*sin(s.x*3.8+s.y*12.)+.014*(fine-.5);
    float major=band(la,.245,.115)*.98+band(la,-.230,.115)*.86+band(la,-.58,.073)*.59+band(la,.61,.077)*.74;
    float stripes=.5+.5*sin(la*59.+3.9*q.y+fine*1.85);
    float fil=.5+.5*sin(la*198.+9.2*fine+2.1*sin(s.x*10.+q.x*5.));
    vec3 cloud=mix(vec3(.44,.333,.25),vec3(.73,.618,.48),clamp(.46+(fine-.5)*1.30+(q.y-.5)*.26,0.,1.));
    vec3 belt=mix(vec3(.225,.075,.037),vec3(.53,.262,.129),clamp(fine*1.18+(stripes-.5)*.27,0.,1.));
    cloud=mix(cloud,belt,clamp(major*.93+(stripes-.5)*.16,0.,.94));
    float ribbons=band(la,.395,.013)+band(la,-.085,.014)+band(la,-.41,.018)+band(la,.532,.015);
    cloud*=1.-.175*clamp(ribbons,0.,1.);
    cloud*=.865+.12*stripes+.075*fil+.36*(thread-.5)+.22*(streaks-.5)+.073*micro;
    cloud+=vec3(.13,.111,.085)*(crest-.72)+vec3(.078,.059,.035)*(smallStorms-.5);
    float cistern=spow(max(0.,streaks-.46)*2.6,1.6);
    cloud+=vec3(.13,.111,.087)*cistern*(.3+.7*major);
    float gr=length(gd)+.038*(fine-.5)+.047*sin(gd.x*2.+gd.y*3.);
    float ga=atan(gd.y,gd.x+.00001),spir=.5+.5*sin(gr*28.-ga*2.+4.*fine);
    vec3 storm=mix(vec3(.38,.095,.038),vec3(.70,.285,.126),clamp(.42+spir*.26+(fine-.42)*.57,0.,1.));
    storm+=vec3(.09,.053,.026)*exp(-gr*gr*8.);storm*=.92+.25*(thread-.5)+.12*micro;
    cloud=mix(cloud,vec3(.71,.56,.39)*( .9+fine*.18),exp(-abs(gr-1.04)*12.)*.84);
    cloud=mix(cloud,storm,(1.-smoothstep(.78,1.04,gr))*.96);
    gl_FragColor=vec4(cloud,1.);
  }`;
const earthPaint=`
  uniform sampler2D coast;
  void main(){vec2 p=(v-.5)*vec2(6.2831853,3.14159265);
    vec2 q=vec2(fb(p*3.+11.),fb(p*3.-26.));
    float ridge=fb(p*27.+q*8.),detail=fb(p*81.+ridge*3.);
    vec2 cUV=v+(vec2(ridge,detail)-.5)*vec2(.006,.009);
    float land=smoothstep(.16,.82,texture2D(coast,cUV).r);
    float shelf=(texture2D(coast,cUV+vec2(.003,0)).r+texture2D(coast,cUV-vec2(.003,0)).r+texture2D(coast,cUV+vec2(0,.005)).r+texture2D(coast,cUV-vec2(0,.005)).r)*.25;
    float mountain=1.-abs(2.*fb(p*vec2(9.,16.)+q*6.3)-1.);
    vec3 ocean=mix(vec3(.033,.077,.113),vec3(.122,.197,.247),q.x*.55+ridge*.45);
    vec3 ice=mix(vec3(.205,.258,.273),vec3(.74,.774,.756),clamp(.22+ridge*.48+detail*.22+mountain*.25,0.,1.));
    ice*=.82+.18*detail+.12*mountain;
    vec3 c=mix(ocean,ice,land);c+=vec3(.092,.141,.157)*shelf*(1.-land);
    float lead=1.-smoothstep(.002,.019,abs(fb(p*17.+q*3.)-.46));c*=1.-lead*(.19+.07*land);
    float pack=smoothstep(.74,1.45,abs(p.y)+.14*ridge)*(.6+.37*smoothstep(.39,.63,detail));c=mix(c,ice*1.06,pack*.84);
    gl_FragColor=vec4(c,1.);
  }`;
function atmosphere(color:T.Color,power:number,intensity:number,scale:number){
  const mat=new T.ShaderMaterial({side:T.BackSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false,uniforms:{tint:{value:color},power:{value:power},strength:{value:intensity},spread:{value:scale-1}},vertexShader:sphereVert,fragmentShader:`
    varying vec3 wN;varying vec3 eye;uniform vec3 tint;uniform float power,strength,spread;
    void main(){float f=abs(dot(normalize(wN),normalize(eye)));
      float b=(1.+spread)*sqrt(max(1.-f*f,0.));float altitude=max(0.,b-1.)/max(spread,.0001);
      float fall=exp(-altitude*power*2.45)*(1.-smoothstep(.52,1.,altitude));gl_FragColor=vec4(tint,fall*strength);}`});
  const mesh=new T.Mesh(new T.SphereGeometry(1,128,72),mat);mesh.scale.setScalar(scale);mesh.renderOrder=-4;return mesh;
}
function stars(){
  const root=new T.Group(),rand=randomSequence(0x831f97),pos:number[]=[],cols:number[]=[],sizes:number[]=[],seeds:number[]=[];
  for(let i=0;i<18700;i++){
    const lat=i>15400?(rand()+rand()+rand()-1.5)*.19:Math.asin(rand()*2-1),lon=rand()*TAU;
    const d=V(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon));
    if(i>15400)d.applyAxisAngle(V(0,0,1),-.43);
    pos.push(...d.multiplyScalar(485).toArray());const temp=rand();
    const c=new T.Color(temp<.16?0x9abdec:temp>.83?0xecc59e:0xd0d8e0);
    const v=rand(),strength=.24+Math.pow(v,5)*1.32;c.multiplyScalar(strength);cols.push(c.r,c.g,c.b);
    sizes.push(.80+v*.71+(v>.975?(v-.975)*75:0));seeds.push(rand()*6.28);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  geo.setAttribute('size',new T.Float32BufferAttribute(sizes,1));geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
  const mat=new T.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:{value:0},dpr:{value:1}},vertexShader:`
    attribute float size,seed;uniform float time,dpr;varying vec3 c;varying float big;
    void main(){c=color*(.94+.06*sin(seed+time*.42));big=step(1.67,size);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,size*dpr*1.32);}
  `,fragmentShader:`varying vec3 c;varying float big;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float v=exp(-dot(p,p)*3.7)+big*.13*(exp(-p.x*11.)+exp(-p.y*11.));gl_FragColor=vec4(c,v*.77);}`});
  const points=new T.Points(geo,mat);points.frustumCulled=false;points.renderOrder=-11;root.add(points);return {root,mat};
}

function gasRibbon(){
  const p:number[]=[],uv:number[]=[],idx:number[]=[];
  const path=new T.CubicBezierCurve3(V(-62.0,-16.8,-129),V(-31,-11,-135),V(-3,37,-130),V(32.60,11.6,-120.25));
  for(let i=0;i<=260;i++){
    const s=i/260,pt=path.getPoint(s),tan=path.getTangent(s),side=V(-tan.y,tan.x,0).normalize(),width=1.05+4.05*Math.sin(Math.PI*s)+2.3*s;
    for(const sign of [-1,1]){p.push(...pt.clone().addScaledVector(side,width*sign).toArray());uv.push(s,sign);}
    if(i<260){const k=i*2;idx.push(k,k+2,k+3,k,k+3,k+1);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{time:{value:0},power:{value:0},front:{value:0},opacity:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:glslNoise+`
    varying vec2 v;uniform float time,power,front,opacity;
    void main(){float s=v.x,y=v.y,t=time*.12,env=1.-smoothstep(.68,1.,abs(y));
      vec2 flow=vec2(s*17.-t,y*1.5+sin(s*9.));float warp=fb(flow*.78+6.);
      float f=fb(flow+vec2(warp*4.,warp*2.2)),fine=fb(vec2(s*85.-t*2.9,y*7.5)+f*4.);
      float eddy=fb(vec2(s*42.-t*1.4,y*4.8)+vec2(fine,warp)*3.4);
      float a=0.,threads=0.;for(int i=0;i<9;i++){float k=float(i);float shift=.22*sin(s*(6.3+k*.41)+k*1.62-t*.17)+.17*sin(s*18.+k*.78+.8*warp)+.35*(f-.5)+.10*(fine-.5);
        float d=abs(y-shift);a+=exp(-d*(8.+k*.51))*(.045+.042*sin(k+1.));threads+=exp(-d*(65.+k*2.))*.092;}
      float soft=exp(-y*y*4.)*(.18+.85*f+.62*eddy);
      vec3 color=mix(vec3(.12,.34,.50),vec3(.84,.36,.17),smoothstep(.04,.68,s));
      vec3 col=color*(soft*.215+a*(.21+f*.75)+threads*(.39+.87*fine)+spow(max(0.,eddy-.34),1.9)*soft*1.35);
      float beamY=.022*sin(s*24.-t*2.)+.016*sin(s*89.);float dist=abs(y-beamY);
      float behind=1.-smoothstep(front-.025,front+.025,s);float head=exp(-abs(s-front)*32.);
      col+=power*(vec3(2.35,1.03,.34)*exp(-dist*69.)+vec3(.85,.24,.042)*exp(-dist*9.)+head*vec3(.80,.47,.17)*soft)*behind;
      gl_FragColor=vec4(col,env*opacity*smoothstep(0.,.045,s));}`});
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=-2;return {mesh,mat,path};
}

export function createCosmos(renderer:T.WebGLRenderer,basis:T.Quaternion){
  const root=new T.Group();root.quaternion.copy(basis);
  const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:sphereVert,fragmentShader:glslNoise+`
    varying vec3 N;void main(){vec3 d=normalize(N);vec2 p=vec2(atan(d.x,-d.z+.00001),asin(clamp(d.y,-1.,1.)));float ridge=p.y+.29*sin(p.x*1.3)+.12;
      float dust=exp(-ridge*ridge*20.)*fb(p*vec2(7.,12.)+8.);float l=fb(p*42.+4.);
      gl_FragColor=vec4(vec3(.0041,.0063,.0105)+vec3(.013,.017,.026)*dust*(.30+l)+vec3(.0032,.0024,.0020)*l,1.);}`});
  const sky=new T.Mesh(new T.SphereGeometry(500,80,48),skyMat);sky.renderOrder=-12;root.add(sky);
  const st=stars();root.add(st.root);
  const atlas=makeCoastAtlas(),coast=new T.CanvasTexture(atlas.canvas);coast.wrapS=T.RepeatWrapping;
  const jmap=bake(renderer,jovianPaint,3072,1536),emap=bake(renderer,earthPaint,2048,1024,{coast:{value:coast}});coast.dispose();
  const sphere=new T.SphereGeometry(1,160,96);
  const jupiterMat=new T.ShaderMaterial({uniforms:{map:{value:jmap},time:{value:0},impact:{value:0},wavePhase:{value:0},impactAxis:{value:V()},dim:{value:1}},vertexShader:sphereVert,fragmentShader:glslNoise+`
    varying vec3 N,wN,eye;uniform sampler2D map;uniform float time,impact,wavePhase,dim;uniform vec3 impactAxis;
    void main(){vec3 n=normalize(N),viewN=normalize(eye);
      float lat=asin(clamp(n.y,-1.,1.));float lon=atan(n.x,n.z+.00001);vec2 uv=vec2(lon/6.2831853+.5,lat/3.14159265+.5);
      uv.x+=.00019*time*(.32+sin(lat*13.)*.46)+.0006*sin(lat*32.+time*.19);
      vec3 col=texture2D(map,uv).rgb;float mu=max(0.,dot(normalize(wN),viewN));
      float light=dot(n,normalize(vec3(-.75,.65,.065)));float diffuse=.029+.88*spow(clamp((light+.055)/1.055,0.,1.),.84);
      float fres=spow(1.-mu,3.8);col*=diffuse*(.71+.29*spow(mu,.43));
      col+=vec3(.23,.118,.053)*fres*(.13+.87*smoothstep(-.16,.75,light));
      float dr=length(n-impactAxis);float curl=.008*(noise2(n.xy*94.)-.5);
      float wave=exp(-abs(dr-(.037+.34*wavePhase)-curl)*137.)+.33*exp(-abs(dr-(.021+.32*wavePhase))*81.);
      col+=vec3(1.48,.50,.084)*impact*(wave+exp(-dr*23.)*.69);
      gl_FragColor=vec4(col*dim,1.);}`});
  const jup=new T.Group();jup.position.set(65,-25,-144);jup.scale.setScalar(54);jup.rotation.set(-.50,0,-.22);
  jupiterMat.uniforms.impactAxis.value.copy(V(32.60,11.6,-120.25).sub(jup.position).applyQuaternion(jup.quaternion.clone().invert()).normalize());
  const jm=new T.Mesh(sphere,jupiterMat);jm.renderOrder=-7;jup.add(jm,atmosphere(new T.Color(.51,.229,.088),1.3,.50,1.036));root.add(jup);

  const earthMat=new T.ShaderMaterial({uniforms:{map:{value:emap},time:{value:0},near:{value:0},dim:{value:1}},vertexShader:sphereVert,fragmentShader:glslNoise+`
    varying vec3 N,wN,eye,localEye;uniform sampler2D map;uniform float time,near,dim;
    void main(){vec3 n=normalize(N);float la=asin(clamp(n.y,-1.,1.)),lo=atan(n.x,n.z+.00001);vec2 uv=vec2(lo/6.2831853+.5,la/3.14159265+.5);
      vec3 col=texture2D(map,uv+vec2(time*.00009,0)).rgb;float mu=max(0.,dot(normalize(wN),normalize(eye)));
      vec3 light=normalize(mix(vec3(.76,.37,-.79),vec3(-.83,.45,-.43),near));float nd=dot(n,light);
      float lit=smoothstep(-.055,.80,nd);col*=vec3(.49,.67,.82)*(.041+lit*.90);
      float rim=spow(1.-mu,3.65),cs=clamp(dot(normalize(localEye),-light),-1.,1.),g=.74;
      float rayleigh=3./(16.*3.14159265)*(1.+cs*cs);
      float mie=3./(8.*3.14159265)*(1.-g*g)*(1.+cs*cs)/max((2.+g*g)*spow(1.+g*g-2.*g*cs,1.5),1.e-5);
      float airMass=1./sqrt(max(mu*mu+.0035,.0035)),sunPath=1./sqrt(max(nd*nd+.08,.08));
      vec3 optical=vec3(.010,.033,.071)*airMass;
      vec3 scatter=(1.-exp(-optical))*exp(-vec3(.012,.019,.033)*sunPath)*(rayleigh*4.2+mie*.43);
      col=col*exp(-optical*.35)+scatter*(.32+.68*lit)+vec3(.028,.325,.73)*rim*(.28+.72*lit);
      gl_FragColor=vec4(col*dim,1.);}`});
  const earth=new T.Group(),em=new T.Mesh(sphere,earthMat);em.renderOrder=-7;earth.add(em);
  const cloudsMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},dim:{value:1},near:{value:0}},vertexShader:sphereVert,fragmentShader:glslNoise+`
    varying vec3 N;uniform float time,dim,near;void main(){vec3 n=normalize(N);vec2 p=vec2(atan(n.x,n.z+.00001),asin(clamp(n.y,-1.,1.)));p.x+=time*.00061;
    float lat=p.y; p=vec2(p.x+.091*sin(p.y*17.)+.08*sin(p.x*9.+p.y*23.),p.y);float a=fb(p*vec2(8.,23.)+fb(p*6.)*2.);float nL=dot(n,normalize(mix(vec3(.76,.37,-.79),vec3(-.83,.45,-.43),near)));
    vec3 c=mix(vec3(.018,.038,.066),vec3(.61,.72,.78),smoothstep(-.05,.80,nL));gl_FragColor=vec4(c*dim,smoothstep(.43,.72,a)*(.029+.54*smoothstep(-.12,.78,nL)));}`});
  const cloud=new T.Mesh(sphere,cloudsMat);cloud.scale.setScalar(1.004);cloud.renderOrder=-5;earth.add(cloud,atmosphere(new T.Color(.022,.39,.94),1.34,.87,1.023));
  const aurMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:{value:0}},vertexShader:sphereVert,fragmentShader:glslNoise+`
    varying vec3 N,wN,eye;uniform float time;
    void main(){vec3 n=normalize(N);float lo=atan(n.x,n.z+.00001),lat=asin(clamp(n.y,-1.,1.)),t=time*.10;
      float curtain=.83+.11*sin(lo*4.6+t*.31)+.067*sin(lo*11.-t*.52)+.026*sin(lo*39.+t);
      float d=lat-curtain,stream=fb(vec2(lo*108.+t,lat*8.));float body=exp(-abs(d)*25.)*(.16+stream*.83);
      float fold=exp(-abs(d-.067-.039*sin(lo*18.-t))*32.);
      float rim=spow(1.-max(0.,dot(normalize(wN),normalize(eye))),.65);
      vec3 c=(vec3(.009,.55,.58)*body+vec3(.113,.09,.49)*fold*.56)*(.35+rim);
      gl_FragColor=vec4(c,.85);}`});
  const aurora=new T.Mesh(sphere,aurMat);aurora.scale.setScalar(1.014);aurora.renderOrder=-3;earth.add(aurora);
  const enginesPos:number[]=[],erand=randomSequence(1979);
  while(enginesPos.length<30000){
    const angle=(erand()-.5)*TAU,y=erand()*2-1,lat=Math.asin(y);
    if(!atlas.isLand(angle,lat)||lat<-.99)continue;
    const r=Math.sqrt(Math.max(0,1-y*y));enginesPos.push(1.008*r*Math.sin(angle),1.008*y,1.008*r*Math.cos(angle));
  }
  const eg=new T.BufferGeometry();eg.setAttribute('position',new T.Float32BufferAttribute(enginesPos,3));
  const enginesMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:{value:0},near:{value:0},dpr:{value:1}},vertexShader:`
    uniform float time,near,dpr;varying float a;
    void main(){vec3 n=normalize(position);float nd=dot(n,normalize(mix(vec3(.76,.37,-.79),vec3(-.83,.45,-.43),near)));
      float cluster=.5+.5*sin(n.y*38.+n.x*19.)*cos(n.x*31.+n.z*16.);
      a=(.31+.69*exp(-abs(nd+.22)*2.5))*(1.-smoothstep(-.12,.31,nd))*smoothstep(.36,.91,cluster)*(.79+.21*sin(time*1.3+position.x*288.));
      gl_PointSize=dpr*mix(.64,1.1+a*1.45,near);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying float a;void main(){vec2 p=(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.17,.81,1.62,a*exp(-3.*dot(p,p)));}`});
  const epoints=new T.Points(eg,enginesMat);epoints.renderOrder=-4;earth.add(epoints);root.add(earth);

  const gas=gasRibbon();root.add(gas.mesh);
  const shockMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{phase:{value:0},power:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:glslNoise+`
    varying vec2 v;uniform float phase,power;void main(){float r=length(v),a=atan(v.y,v.x+.0001),f=noise2(vec2(a*17.,phase*4.));float radius=.11+.80*phase;
    float w=r-radius-(f-.5)*.020;float shell=exp(-abs(w)*85.)+.49*exp(-abs(w+.038)*31.)+.14*exp(-abs(w)*10.);
    float jets=spow(.5+.5*sin(a*49.+f*13.),7.)*exp(-abs(w)*12.);
    vec3 col=vec3(2.0,.69,.14)*(shell*(.64+.36*f)+jets*.18)+vec3(1.8,.81,.22)*exp(-r*10.);
    gl_FragColor=vec4(col,power*(1.-smoothstep(.87,1.,r)));}`});
  const shock=new T.Mesh(new T.PlaneGeometry(25.65,21.60),shockMat);shock.position.set(21.53,7.66,-79.45);shock.renderOrder=-1;root.add(shock);
  const sunMat=new T.ShaderMaterial({uniforms:{time:{value:0},dim:{value:1}},vertexShader:sphereVert,fragmentShader:glslNoise+`
    varying vec3 N,wN,eye;uniform float time,dim;void main(){vec3 n=normalize(N);vec2 p=vec2(atan(n.x,n.z+.00001),asin(clamp(n.y,-1.,1.)));float v=fb(p*18.+fb(p*5.+time*.014)*3.1);float f=fb(p*61.+v*3.);
      float mu=max(0.,dot(normalize(wN),normalize(eye)));vec3 c=mix(vec3(.55,.085,.018),vec3(1.60,.81,.26),clamp(v*.9+f*.25,0.,1.));
      gl_FragColor=vec4(c*(.57+.43*spow(mu,.3))*dim,1.);}`});
  const sun=new T.Group();sun.position.set(53,7,-153);const sm=new T.Mesh(sphere,sunMat);sm.scale.setScalar(24.5);sm.renderOrder=-7;sun.add(sm);
  const coronaMat=new T.ShaderMaterial({uniforms:{time:{value:0},dim:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:glslNoise+`
    varying vec2 v;uniform float time,dim;void main(){float r=length(v),a=atan(v.y,v.x+.00001),s=.41;float tendril=fb(vec2(a*8.+.34*sin(r*14.-time*.09),r*6.-time*.07));
    float hair=fb(vec2(a*37.+.65*sin(r*21.+a*4.),r*13.));float ray=spow(tendril,2.4)*1.85+hair*.32;
    float halo=exp(-max(0.,r-s)*(9.2-ray*3.7))*(.16+ray*.52);
    float promin=.42+(.035+.065*tendril)*(.5+.5*sin(a*12.+tendril*6.));float loop=exp(-abs(r-promin)*144.)*(.23+ray*.6);
    vec3 c=vec3(1.24,.33,.044)*(halo+loop*.85)+vec3(.51,.069,.016)*exp(-max(0.,r-s)*3.)*.11;
    gl_FragColor=vec4(c*dim,smoothstep(.38,.413,r)*(1.-smoothstep(.83,1.,r)));}`});
  const corona=new T.Mesh(new T.PlaneGeometry(127,127),coronaMat);corona.position.z=1;corona.lookAt(V(-53,-7,153));corona.renderOrder=-6;sun.add(corona);root.add(sun);
  const windP:number[]=[],windU:number[]=[];const wr=randomSequence(519);
  for(let i=0;i<340;i++){
    const x=wr()*189-97,y=wr()*104-52,z=-112+wr()*19,dx=x-46,dy=y-6;const len=Math.hypot(dx,dy)||1,sz=.16+wr()*2.10;
    windP.push(x,y,z,x+dx/len*sz,y+dy/len*sz,z);windU.push(wr(),wr());
  }
  const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(windP,3));wg.setAttribute('seed',new T.Float32BufferAttribute(windU,1));
  const windMat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{time:{value:0}},vertexShader:`
    attribute float seed;uniform float time;varying float alpha;void main(){vec2 d=position.xy-vec2(46.,6.);float phase=fract(time*.13+floor(position.z)*.071);
    vec3 p=position;p.xy+=d*.045*phase;alpha=sin(phase*3.14159)*(.07+seed*.31);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(.80,.28,.087,alpha);}'});
  const wind=new T.LineSegments(wg,windMat);wind.renderOrder=-1;root.add(wind);
  return {root,update(t:number,weather:Weather,cam:T.PerspectiveCamera,e:number,power:number,front:number,shockPhase:number,shockPower:number){
    root.position.copy(cam.position);
    const near=weather==='earth',flare=weather==='flare',jov=weather==='jupiter';
    jup.visible=jov;earth.visible=!flare;sun.visible=wind.visible=flare;
    if(near){earth.position.set(4,-76,-148);earth.scale.setScalar(83);earth.rotation.z=.24;}
    else{earth.position.set(-65,-17.45,-135);earth.scale.setScalar(4.85);earth.rotation.z=-.33;}
    const dim=1-e*.81;sunMat.uniforms.dim.value=coronaMat.uniforms.dim.value=dim;jupiterMat.uniforms.dim.value=dim;earthMat.uniforms.dim.value=dim;cloudsMat.uniforms.dim.value=dim;
    earthMat.uniforms.near.value=enginesMat.uniforms.near.value=cloudsMat.uniforms.near.value=near?1:0;
    gas.mesh.visible=jov||power>.04;gas.mat.uniforms.opacity.value=dim;gas.mat.uniforms.power.value=power;gas.mat.uniforms.front.value=front;
    jupiterMat.uniforms.impact.value=shockPower;jupiterMat.uniforms.wavePhase.value=shockPhase;
    shock.visible=shockPower>.005;shockMat.uniforms.phase.value=shockPhase;shockMat.uniforms.power.value=shockPower;
    for(const mat of [st.mat,jupiterMat,earthMat,cloudsMat,aurMat,enginesMat,gas.mat,sunMat,coronaMat,windMat])mat.uniforms.time.value=t;
    st.mat.uniforms.dpr.value=enginesMat.uniforms.dpr.value=renderer.getPixelRatio();
  }};
}
