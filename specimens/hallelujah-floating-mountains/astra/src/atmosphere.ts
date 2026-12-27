import * as T from 'three'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {buildCloudbanks} from './cloudbanks'
import {V,rng} from './terrain-math'
export type Mood='morning'|'night'|'sunset'
export const palette={
  morning:{zen:'#266e89',horizon:'#9bc6c9',sun:'#ffce81',fog:'#84a6ae',light:'#ffcf8c',hemi:'#b1e1eb',ground:'#4d6570',crest:'#ffe7be',trough:'#416679',power:3.25,fill:1.18},
  night:{zen:'#11152f',horizon:'#505474',sun:'#96bdfb',fog:'#3d4668',light:'#9ab2ff',hemi:'#95b6e7',ground:'#4b3c78',crest:'#8d94bf',trough:'#383c64',power:1.03,fill:.77},
  sunset:{zen:'#665774',horizon:'#e69a6d',sun:'#ffcb79',fog:'#b98678',light:'#ff9d51',hemi:'#e4b9bd',ground:'#604c62',crest:'#ffb886',trough:'#896f7d',power:2.85,fill:1.07}
}
const noiseFunctions=`
uniform sampler2D uNoise;
float n2(vec2 p){vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);return texture2D(uNoise,(i+f+.5)/256.).r;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 k=i.xy+vec2(37.,17.)*i.z+f.xy;vec2 v=texture2D(uNoise,(k+.5)/256.).rg;return mix(v.x,v.y,f.z);}
float f2(vec2 p){return n2(p)*.54+n2(p*2.07+11.)*.27+n2(p*4.19-7.)*.13+n2(p*8.39+13.)*.06;}
`
function noiseTexture(){
  const n=256,r=rng(247),values=Uint8Array.from({length:n*n},()=>Math.floor(r()*256)),bytes=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;bytes[i*4]=values[i];bytes[i*4+1]=values[((y+17)&255)*256+((x+37)&255)];bytes[i*4+3]=255}
  const t=new T.DataTexture(bytes,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
export function createAtmosphere(scene:T.Scene,camera:T.PerspectiveCamera){
  const colors=palette.morning
  const u={uNoise:{value:noiseTexture()},uTime:{value:0},uDark:{value:0},uStorm:{value:0},uZen:{value:new T.Color(colors.zen)},uHorizon:{value:new T.Color(colors.horizon)},uSun:{value:new T.Color(colors.sun)},uSunDir:{value:V(.39,.19,-.88).normalize()},uCrest:{value:new T.Color(colors.crest)},uTrough:{value:new T.Color(colors.trough)}}
  const sky=new T.Mesh(new T.SphereGeometry(1180,32,18),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,
    vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 vDir;uniform float uTime,uDark,uStorm;uniform vec3 uZen,uHorizon,uSun,uSunDir;`+noiseFunctions+`
    void main(){
      vec3 d=normalize(vDir);float elev=max(d.y,0.);
      vec3 sky=mix(uHorizon,uZen,smoothstep(-.065,.28,d.y));
      float sun=clamp(dot(d,uSunDir),0.,1.);
      sky=mix(sky,vec3(.97,.65,.31),.37*pow(sun,7.)*(1.-uDark)*(1.-uStorm));sky+=uSun*(.35*pow(sun,10.)+.48*pow(sun,100.)+2.1*pow(sun,2200.)+1.7*smoothstep(.99978,.99994,sun))*(1.-.82*uDark);
      vec3 pdir=normalize(vec3(-.288,.174,-.947));
      vec3 axis=normalize(cross(vec3(0.,1.,0.),pdir)),up=cross(pdir,axis);
      vec2 q=vec2(dot(d,axis),dot(d,up))/.085;
      float rad=length(q);if(rad<1.035&&dot(d,pdir)>0.){
        float zz=sqrt(max(0.,1.-rad*rad));vec3 n=normalize(vec3(q,zz));
        float lat=dot(n,normalize(vec3(.17,.975,.11)));
        float turbulence=f2(vec2(lat*21.,n.x*3.+n.z*2.));
        float bands=.5+.5*sin(lat*39.+turbulence*5.+sin(lat*11.)*1.7);
        float fine=.5+.5*sin(lat*93.+3.8*turbulence);
        vec3 gas=mix(vec3(.39,.40,.35),vec3(.9,.74,.51),bands*.69+fine*.14)*(.21+.79*max(dot(n,normalize(vec3(-.82,.38,.43))),0.));
        gas=mix(gas,vec3(.37,.45,.67)*(.56+.68*bands),uDark);
        float mask=(1.-smoothstep(.987,1.,rad))*(.37+.24*uDark);
        sky=mix(sky,gas,mask);sky+=uHorizon*.09*exp(-abs(rad-.997)*96.);
      }
      vec2 sheet=d.xz/(elev+.105);float wisps=f2(sheet*vec2(2.4,8.)+vec2(uTime*.013,5.));
      float w=smoothstep(.53,.78,wisps)*smoothstep(-.03,.11,d.y)*(.24-.15*uDark);
      sky=mix(sky,mix(uHorizon,uSun,.45),w);
      vec2 st=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*650.;
      float star=step(.993,n2(floor(st)+3.))*pow(max(1.-length(fract(st)-.5)*2.,0.),2.);
      sky+=vec3(.86,.91,1.)*star*uDark*(1.-step(rad,1.)*step(0.,dot(d,pdir)))*1.9*smoothstep(-.02,.18,d.y);
      gl_FragColor=vec4(sky,1.);
    }`}))
  sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky)
  buildCloudbanks(scene,u)
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const base=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:depth})
  const vol=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const view={uInvP:{value:camera.projectionMatrixInverse},uWorld:{value:camera.matrixWorld},uEye:{value:camera.position},uDepth:{value:depth}}
  const screenVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const cloudMaterial=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...u,...view},vertexShader:screenVertex,
    fragmentShader:`varying vec2 vUv;uniform mat4 uInvP,uWorld;uniform vec3 uEye,uSunDir,uCrest,uTrough,uHorizon,uSun;uniform float uTime,uDark;uniform sampler2D uDepth;`+noiseFunctions+`
    float field(vec3 p){
      vec3 q=p*.077+vec3(uTime*.009,3.,uTime*.004);
      float large=n3(q*.39),mid=n3(q),fine=n3(q*2.13+large*1.8);
      float shape=large*.47+mid*.30+fine*.16+n3(q*4.4+mid)*.07;
      return (-39.+(shape-.48)*80.-p.y)*.068;
    }
    void main(){
      vec4 p=uInvP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(mat3(uWorld)*(p.xyz/p.w));
      float z=texture2D(uDepth,vUv).r; vec4 surface=uInvP*vec4(vUv*2.-1.,z*2.-1.,1.);
      float stopAt=min(880.,length(surface.xyz/surface.w)); float entry=0.,end=stopAt;
      if(abs(d.y)<.0001){if(uEye.y> -11.){gl_FragColor=vec4(0.);return;}}
      else{float a=(-10.-uEye.y)/d.y,b=(-68.-uEye.y)/d.y;entry=max(0.,min(a,b));end=min(end,max(a,b));}
      if(entry>=end){gl_FragColor=vec4(0.);return;}
      float stride=clamp((end-entry)/34.,1.,11.5);
      float dist=entry+stride*.33,alpha=0.;vec3 sum=vec3(0.);
      for(int j=0;j<54;j++){
        if(dist>=end||alpha>.992)break;
        vec3 pos=uEye+d*dist;float den=field(pos);
        if(den>0.){
          float extinction=1.-exp(-min(den,1.5)*min(stride,end-dist)*.19);
          float sh=field(pos+uSunDir*8.+vec3(0.,2.8,0.));
          float light=clamp((den-sh)*2.55+.30,0.,1.);
          float top=clamp((pos.y+62.)/33.,0.,1.);
          vec3 col=mix(uTrough,uCrest,clamp(light*.83+top*.16,0.,1.))*(.83+.19*light);
          col+=uSun*.10*pow(max(dot(d,uSunDir),0.),5.)*(1.-uDark);
          col=mix(col,uHorizon,1.-exp(-dist*.00215));
          sum+=(1.-alpha)*extinction*col;alpha+=(1.-alpha)*extinction;
        }
        dist+=stride;
      }
      gl_FragColor=vec4(sum,alpha);
    }`})
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),quadScene=new T.Scene()
  quadScene.add(new T.Mesh(new T.PlaneGeometry(2,2),cloudMaterial))
  const aerial=new ShaderPass(new T.ShaderMaterial({uniforms:{uColor:{value:base.texture},uVolume:{value:vol.texture},uDepth:{value:depth},uSolar:{value:new T.Vector2()},uSun:u.uSun,uDark:u.uDark,uStorm:u.uStorm,uEnabled:{value:1},uStrength:{value:1}},
    vertexShader:screenVertex,fragmentShader:`
    varying vec2 vUv;uniform sampler2D uColor,uVolume,uDepth;uniform vec2 uSolar;uniform vec3 uSun;uniform float uDark,uStorm,uEnabled,uStrength;
    void main(){
      vec4 cl=texture2D(uVolume,vUv);vec3 col=texture2D(uColor,vUv).rgb*(1.-cl.a)+cl.rgb;
      vec2 delta=uSolar-vUv;float vis=0.;
      for(int i=0;i<14;i++){vec2 p=clamp(vUv+delta*(float(i)+.5)/14.,0.,1.);vis+=smoothstep(.9993,.99997,texture2D(uDepth,p).r);}
      float beams=vis/14.*exp(-length(delta)*2.2)*(.092+.125*uStorm)*(1.-uDark*.88)*uEnabled;
      float fan=.57+.25*sin(atan(delta.y,delta.x)*87.)+.13*sin(atan(delta.y,delta.x)*36.+.5);col+=uSun*beams*fan;
      float edge=dot(vUv-.5,vUv-.5);col*=1.-.23*edge;
      gl_FragColor=vec4(col,1.);
    }`}))
  const light=new T.DirectionalLight(colors.light,3);light.position.copy(V(95,117,47));light.target.position.set(0,0,-24);scene.add(light,light.target)
  light.castShadow=true;Object.assign(light.shadow.camera,{left:-118,right:118,top:100,bottom:-100,near:.5,far:390});light.shadow.camera.updateProjectionMatrix()
  light.shadow.mapSize.set(2048,2048);light.shadow.bias=-.00027;light.shadow.normalBias=.19
  const hemi=new T.HemisphereLight(colors.hemi,colors.ground,1.4);scene.add(hemi)
  const fog=new T.FogExp2(colors.fog,.0051);scene.fog=fog
  const solar=V()
  return {base,depth,aerial,uniforms:u,resize(w:number,h:number){base.setSize(w,h);vol.setSize(Math.ceil(w*.53),Math.ceil(h*.53))},
    update(t:number,m:Mood,blend:number){
      const p=palette[m],approach=(k:T.Color,x:string)=>k.lerp(new T.Color(x),blend)
      u.uTime.value=t;u.uDark.value+=((m==='night'?1:0)-u.uDark.value)*blend;u.uStorm.value+=((m==='sunset'?1:0)-u.uStorm.value)*blend
      approach(u.uZen.value,p.zen);approach(u.uHorizon.value,p.horizon);approach(u.uSun.value,p.sun);approach(u.uCrest.value,p.crest);approach(u.uTrough.value,p.trough)
      approach(light.color,p.light);approach(hemi.color,p.hemi);approach(hemi.groundColor,p.ground);approach(fog.color,p.fog)
      light.intensity+=(p.power-light.intensity)*blend;hemi.intensity+=(p.fill-hemi.intensity)*blend
      u.uSunDir.value.copy(V(.39,.19-u.uStorm.value*.12,-.88).normalize())
      light.position.set(130,90-u.uStorm.value*44,11-u.uStorm.value*47)
      fog.density=.00275+u.uDark.value*.00032
      sky.position.copy(camera.position);solar.copy(u.uSunDir.value).multiplyScalar(600).add(camera.position).project(camera)
      aerial.uniforms.uSolar.value.set(solar.x*.5+.5,solar.y*.5+.5);aerial.uniforms.uEnabled.value=solar.z<1?1:0
      aerial.uniforms.uDark.value=u.uDark.value;aerial.uniforms.uStorm.value=u.uStorm.value;aerial.uniforms.uSun.value.copy(u.uSun.value)
    },render(r:T.WebGLRenderer){r.setRenderTarget(base);r.render(scene,camera);r.setRenderTarget(vol);r.render(quadScene,ortho);r.setRenderTarget(null)}
  }
}
