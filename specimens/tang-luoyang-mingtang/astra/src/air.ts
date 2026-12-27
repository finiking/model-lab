import * as T from 'three'
import { randomStream } from './surfaces'

const skyGLSL=`
varying vec3 viewRay;
uniform float time;
uniform int season;
uniform vec3 sun;
uniform sampler2D clouds;
float noise(vec2 p){return texture2D(clouds,p/512.).r;}
float fbm(vec2 p) {
  mat2 m=mat2(1.85, .76,-.76,1.85);
  float f=noise(p)*.5;
  p=m*p;f+=noise(p)*.26;
  p=m*p;f+=noise(p)*.135;
  p=m*p;f+=noise(p)*.07;
  p=m*p;f+=noise(p)*.035;
  return f;
}
vec3 cloudBands(float az,float h){
  vec2 p=vec2(az*4.-time*.0019, h*19.);
  float warp=fbm(p*vec2(1.2,.7)+18.);
  float q=fbm(p+vec2(.4,1.99)*warp);
  float f=fbm(p*vec2(2.6,4.5)+q*vec2(3.,2.7)-.004*time);
  return vec3(warp,q,f);
}
float ridgeLine(float az,float i){
  float x=az*13.+i*171.;
  return .024-i*.023+fbm(vec2(x*.33,11.+i))*.079+(fbm(vec2(x*2.9,7.))-.5)*.056+(noise(vec2(x*21.,23.))-.5)*.009;
}
float hash(vec2 p){return fract(sin(dot(p,vec2(21.253,66.184)))*13547.3211);}
void main(){
  vec3 dir=normalize(viewRay);
  float h=dir.y;
  float az=atan(dir.x,-dir.z);
  float D=length(dir-sun);
  bool night=season==0, fire=season==1;
  vec3 low=night ? vec3(.247,.101,.162) : fire ? vec3(2.,.374,.073) : vec3(1.8,1.036,.63);
  vec3 middle=night ? vec3(.035,.043,.124) : fire ? vec3(.59,.099,.093) : vec3(.67,.78,1.);
  vec3 zenith=night ? vec3(.007,.016,.064) : fire ? vec3(.11,.042,.107) : vec3(.141,.34,.64);
  vec3 sky=mix(low,middle,smoothstep(-.018,.161,h));
  sky=mix(sky,zenith,smoothstep(.014,.44,h));
  vec3 sunTint=night ? vec3(1.,.66,.39) : fire ? vec3(1.,.4,.045) : vec3(1.,.8,.44);
  float a=night?.034:fire?.042:.037;
  float radial=max(0.,D-a);
  sky+=sunTint*(night?.32:1.42)*(.26*exp(-4.*radial)+.85*exp(-18.*radial)+.78*exp(-90.*radial));
  if(night){
    vec2 g=vec2(az,h)*220.;
    float star=hash(floor(g));
    float spark=length(fract(g)-.5);
    sky+=step(.979,star)*(1.-smoothstep(.016,.245,spark))*(.14+pow(star,190.)*1.6)*smoothstep(.016,.155,h);
  }
  float disc=1.-smoothstep(a-.0008,a+.0005,D);
  float maria=fbm(dir.xy*170.);
  vec3 core=night?vec3(2.88,2.16,1.28)*(.22+maria*1.3):vec3(6.7,4.65,2.15);
  sky=mix(sky,core,disc);
  // Elongated, wind-sheared layers above the ridgeline.
  float turn=az-6.2831853*sign(az);
  float mixSky=.5*smoothstep(2.82,3.1415926,abs(az));
  vec3 bands=cloudBands(az,h);
  if(mixSky>0.)bands=mix(bands,cloudBands(turn,h),mixSky);
  float warp=bands.x, q=bands.y, f=bands.z;
  float cover=smoothstep(.418,.71,q*.53+f*.47)*(.9-.7*smoothstep(.14,.48,h))*smoothstep(-.01,.052,h);
  float lit=pow(max(0.,1.-q),1.5)+exp(-D*4.);
  vec3 haze=night?vec3(.063,.051,.124)+vec3(.15,.07,.055)*lit : fire ? vec3(.25,.044,.074)+vec3(1.9,.41,.058)*lit : vec3(1.,.91,.83)+lit*.32;
  sky=mix(sky,haze,cover*(1.-disc*.73));
  if(h<.133){
    for(int j=0;j<4;j++){
      float i=float(j),peak=ridgeLine(az,i);
      if(mixSky>0.)peak=mix(peak,ridgeLine(turn,i),mixSky);
      float hazeDist=clamp((peak-h)*19.,0.,1.);
      vec3 ridge=night?mix(vec3(.075,.063,.13),vec3(.017,.025,.061),i*.32):fire?mix(vec3(.48,.109,.098),vec3(.088,.035,.081),i*.32):mix(vec3(.66,.65,.75),vec3(.195,.285,.395),i*.32);
      ridge+=(night?.03:.18)*sunTint*exp(-D*4.);
      ridge=mix(ridge,low,hazeDist*.19);
      sky=mix(sky,ridge,1.-smoothstep(peak-.0009,peak+.001,h));
    }
  }
  vec3 valley=night?vec3(.058,.048,.119):fire?vec3(.428,.11,.081):vec3(.504,.565,.707);
  sky=mix(sky,valley,1.-smoothstep(-.055,.011,h+warp*.014-.008));
  gl_FragColor=vec4(sky,1.);
}`
export function firmament(scene:T.Scene){
  const rnd=randomStream(51361)
  const noise=new T.DataTexture(Uint8Array.from({length:512*512},()=>Math.floor(rnd()*256)),512,512,T.RedFormat)
  noise.minFilter=T.LinearFilter;noise.magFilter=T.LinearFilter
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true
  const uniform={time:{value:0},season:{value:0},sun:{value:new T.Vector3(-.68,.119,-.748).normalize()},clouds:{value:noise},release:{value:0},lift:{value:0}}
  const sky=new T.Mesh(new T.SphereGeometry(1600,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:uniform,
    vertexShader:`varying vec3 viewRay;void main(){
      viewRay=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:skyGLSL
  }))
  sky.frustumCulled=false;sky.renderOrder=100
  scene.add(sky)
  const count=2510
  const seeds=[],props=[]
  for(let i=0;i<count;i++){
    const near=i<254,sign=rnd()>.5?1:-1
    let x=near?(62+148*rnd())*sign:(rnd()-.5)*1070
    let z=near?rnd()*306-118:rnd()*937-705
    if(Math.abs(x)<59&&z>-173&&z<180)x+=sign*148
    if(i>=1860){
      z=246+rnd()*568
      x=(rnd()-.62)*1050
    }
    const l=.79+1.58*rnd()**1.75
    seeds.push(x,z,rnd(),l)
    props.push(rnd()*6.28,.56+rnd()*.75,rnd(),rnd())
  }
  // The silk envelope is modelled around a small open burner ring.
  const profile=[[.22,-.62],[.37,-.42],[.49,.26],[.47,.54],[.39,.61],[.02,.62]]
  const silk=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),8)
  const motion=`
    attribute vec4 seed,prop;
    uniform float time, release, lift;
    uniform int season;
    varying vec3 tint;
    varying float fade;
    varying vec2 tex;
    float sightLine(vec3 p,vec3 center,vec3 sizes){
      vec3 u=(cameraPosition-p)/sizes;
      vec3 e=(p-center)/sizes;
      vec3 delta=e-u*max(0.,dot(e,u))/max(.0001,dot(u,u));
      return smoothstep(1.,1.58,length(delta));
    }
    void main(){
      float h=fract(seed.z+time*prop.y*.00277+lift*(.046+prop.w*.095));
      float t=prop.x+time*.39;
      float y=10.+h*262.;
      vec3 p=vec3(seed.x+sin(t*.6)*2.3+19.*h+release*4.*sin(t*.21),y,seed.y+3.*sin(t*.43));
      vec4 eye=modelViewMatrix*vec4(p,1.);
      float d=length(eye.xyz);
      fade=smoothstep(14.,55.,d)*smoothstep(0.,.091,h)*(1.-smoothstep(.91,1.,h));
      if(abs(p.x)<58. && abs(p.z)<65.)fade*=smoothstep(85.,108.,y);
      fade*=sightLine(p,vec3(0.,77.,0.),vec3(25.,38.,25.));
      fade*=sightLine(p,vec3(0.,92.,-127.),vec3(23.,71.,23.));
      float s=seed.w*(.82+release*.23)*fade;
      tint=mix(vec3(1.,.11,.009),vec3(1.,.47,.102),prop.z*prop.z);
      tint*=mix(1.,.52,smoothstep(270.,935.,d))*(.97+.078*sin(t*5.)+.034*sin(t*13.5)+release*.35);
      fade*=exp(-d*d*.00000121);
      tex=uv;
      #ifdef HALO
        eye.xy+=position.xy*s*7.5;
        eye.z+=s*.4;
      #else
        vec3 local=position;
        local.x+=local.y*.148*sin(t);
        local.z+=local.y*.16*cos(t*.845);
        eye.xyz+=mat3(viewMatrix)*local*s;
        tex.y=(local.y+.62)/1.24;
      #endif
      gl_Position=projectionMatrix*eye;
    }
  `
  for(const halo of [false,true]){
    const g=new T.InstancedBufferGeometry()
    const body=halo?new T.PlaneGeometry():silk
    g.index=body.index
    g.setAttribute('position',body.attributes.position)
    g.setAttribute('uv',body.attributes.uv)
    g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
    g.setAttribute('prop',new T.InstancedBufferAttribute(new Float32Array(props),4))
    g.instanceCount=count
    const mesh=new T.Mesh(g,new T.ShaderMaterial({
      defines:halo?{HALO:1}:{},uniforms:uniform,vertexShader:motion,
      fragmentShader:`varying vec3 tint; varying vec2 tex; varying float fade;
        void main(){
        #ifdef HALO
          float d=length(tex-.5);
          float k=max(0.,exp(-d*10.)-.008)+exp(-d*31.)*2.8;
          gl_FragColor=vec4(tint*k*fade*.47,1.);
        #else
          float y=tex.y;
          float seam=1.-.28*smoothstep(.468,.5,abs(fract(tex.x*8.)-.5));
          float rim=1.-smoothstep(.022,.036,y);
          vec3 c=(tint*(.98+2.44*(1.-y))+vec3(1.6,.86,.18)*exp(-pow(abs(y-.24)*4.,2.)))*seam;
          c*=.99+.045*cos(y*153.);
          c*=1.-smoothstep(.62,1.,y)*vec3(.36,.69,.72);
          c=mix(c,vec3(.24,.06,.01),rim+.62*smoothstep(.982,.987,y));
          gl_FragColor=vec4(mix(vec3(.123,.076,.109),c,fade),1.);
        #endif
      }`,
      depthWrite:!halo,transparent:halo,blending:halo?T.AdditiveBlending:T.NormalBlending
    }))
    mesh.frustumCulled=false;mesh.renderOrder=halo?5:0;scene.add(mesh)
  }
  const points=new T.BufferGeometry()
  const positions=new Float32Array(17600*3)
  for(let i=0;i<positions.length;i++)positions[i]=rnd()
  points.setAttribute('position',new T.BufferAttribute(positions,3))
  const snow=new T.Points(points,new T.ShaderMaterial({
    uniforms:uniform,
    vertexShader:`uniform float time;varying float alpha;
    void main(){
      vec3 p=(fract(position+vec3(.0028,-.016,.0009)*time)-.5)*vec3(294.,154.,294.);
      p.x+=sin(time*1.1+p.y*.32)*.83;
      vec4 eye=viewMatrix*vec4(p+cameraPosition,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(176./(-eye.z),1.,6.);
      alpha=smoothstep(3.,22.,-eye.z)*(.33+.56*position.x);
    }`,
    fragmentShader:`varying float alpha; void main(){gl_FragColor=vec4(vec3(1.7),alpha*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`,transparent:true,depthWrite:false
  }))
  snow.frustumCulled=false;scene.add(snow)
  return (time:number,mood:number,release:number,lift:number)=>{
    uniform.lift.value=lift
    uniform.time.value=time;uniform.season.value=mood;uniform.release.value=release
    uniform.sun.value.set(-.70,[.124,.112,.105][mood],-.713).normalize()
    snow.visible=mood===2
  }
}
