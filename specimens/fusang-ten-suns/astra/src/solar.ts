import * as T from 'three'
import {v, Batch, rng, tau, cos, sin, PI} from './art'
import {perches} from './tree'

function crowMask(){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const g=c.getContext('2d')!
  g.fillStyle='#000';g.fillRect(0,0,512,512)
  g.translate(256,256);g.rotate(-.19);g.scale(1.13,1.13)
  g.fillStyle=g.strokeStyle='#fff'
  function ink(d:string){g.fill(new Path2D(d))}
  function trace(d:string,w=3){g.lineWidth=w;g.stroke(new Path2D(d))}
  ink('M -26 -35 Q -26 -69 10 -67 L 38 -50 L 19 -49 Q 5 -33 22 -9 Q 41 15 7 65 L -4 85 L -17 60 Q -55 21 -26 -35')
  for(const dir of [1,-1]){
    g.save()
    g.scale(dir,1)
    ink('M 0 13 Q 36 -4 56 -49 Q 114 -34 198 -155 Q 163 -43 147 -21 Q 102 17 66 8 Q 32 46 0 32Z')
    for(let j=0;j<10;j++){
      const x=203-j*2.1-j*j*.85,y=-154+29*j-j*j*.78
      ink('M 41 0 Q '+(137-j*3)+' '+(y*.26)+' '+x+' '+y+' Q '+(x-23)+' '+(y+56)+' 54 11 Z')
    }
    trace('M 59 4 Q 117 32 174 -8 Q 229 -53 196 -86',2)
    ink('M 3 48 Q 12 126 99 126 Q 60 153 3 78 Q 33 154 120 160 Q 28 185 0 84Z')
    g.restore()
  }
  for(const j of [-1,0,1]){
    g.save()
    g.rotate(j*.41)
    trace('M 0 19 L 6 64 L 2 121 L -9 135 M 2 121 L 14 136 M 2 121 L 2 142',6.5)
    g.restore()
  }
  g.fillStyle='#000'
  ink('M -4 -60 L 5 -55 L 3 -51Z')
  return new T.CanvasTexture(c)
}
const vert=`
  varying vec3 viewN;
  varying vec3 objectP;
  void main(){viewN=normalMatrix*normal;objectP=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const surface=`
  varying vec3 viewN;
  varying vec3 objectP;
  uniform float time,mode,phase,big;
  uniform sampler2D noiseTex,crow;
  void main(){
    vec3 n=normalize(viewN);
    vec2 p=n.xy;
    float t=time*.035;
    float st=step(1.5,mode),ec=step(.5,mode)-st;
    vec2 q=objectP.xy+objectP.z*vec2(.7,.23);
    vec4 a=texture2D(noiseTex,q*.39+vec2(-t,t*.37)+phase);
    vec4 b=texture2D(noiseTex,q*.67+a.r*.29+vec2(.5*t,-.48*t));
    float flux=a.r*.66+b.r*.34;
    float arc=abs(b.g-.31)+.25*a.g;
    vec3 sun=mix(vec3(2.65,.216,.002),vec3(5.,1.69,.117),smoothstep(.34,.72,flux));
    sun+=vec3(3.,1.52,.41)*smoothstep(.3,.65,flux)*(1.-smoothstep(.056,.3,arc));
    sun+=vec3(2.32,1.87,.59)*pow(max(n.z,0.),3.)*.93;
    float rim=1.-max(0.,n.z);
    sun+=vec3(3.85,2.25,.72)*pow(rim,6.);
    if(ec>.5){
      sun=vec3(.007,.003,.009)+vec3(.032,.001,.002)*flux;
      sun+=vec3(5.35,.82,.064)*pow(rim,10.)*(.32+flux);
    }
    float mark=texture2D(crow,p*.53+.5).r*big;
    vec3 ink=ec>.5?vec3(1.82,.32,.016):vec3(.225,.020,.002)+vec3(.46,.061,.008)*b.r;
    sun=mix(sun,ink,mark*.996);
    gl_FragColor=vec4(sun,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
const flare=`
  varying vec2 q;
  uniform float time,mode,phase,big;
  uniform sampler2D noiseTex;
  float sq(float x){return x*x;}
  void main(){
    float d=length(q);
    if(d>4.95)discard;
    float st=step(1.5,mode),ec=step(.5,mode)-st;
    float a=atan(q.y,q.x),t=time*.064;
    vec2 radial=q/(d+.0001);
    float r=max(0.,d-1.);
    vec2 n=radial*.64+phase;
    vec4 plume=texture2D(noiseTex,n+vec2(t,-t*.17)+.14*d);
    vec4 flame=texture2D(noiseTex,radial*.47+plume.r*.16-vec2(t*.5,-t)+d*.17);
    float wind=plume.g+.64*flame.r;
    float corona=exp(-r*6.1)*(smoothstep(.46,1.05,wind)+.22);
    float streamer=texture2D(noiseTex,n*.53+t*.08).g;
    float rays=pow(streamer,3.)*exp(-r*1.97);
    float halo=exp(-1.5*r)*.57+exp(-.58*r)*.15;
    float ring=exp(-abs(d-(1.169+.032*plume.g))*72.)*.28;
    float limb=exp(-abs(d-1.0)*25.);
    float ornate=exp(-abs(d-1.37)*125.)*(.36+.19*cos(24.*a))*big;
    float glint=exp(-abs(q.y)*44.-abs(q.x)*.67)*.53;
    vec3 orange=mix(vec3(1.,.34,.036),vec3(1.,.116,.008),ec);
    vec3 col=orange*(corona*1.12+halo*(.58+.19*big)+rays*2.38);
    col+=vec3(1.,.72,.34)*(ring+limb*1.09+ornate+glint);
    col*=1.-smoothstep(3.6,4.94,d);
    gl_FragColor=vec4(col,smoothstep(.962,1.,d));
  }`

export function createSuns(scene:T.Scene,tex:T.Texture){
  const clock={value:0},mode={value:0},crow={value:crowMask()},rand=rng(366)
  const sphere=new T.SphereGeometry(1,52,30),plane=new T.PlaneGeometry(1,1)
  const suns=[...perches,[7,23,-2,1.72]].map(([x,y,z,r],i)=>{
    const uniforms={time:clock,mode,crow,noiseTex:{value:tex},big:{value:i===9?1:0},phase:{value:rand()*3}}
    const globe=new T.Mesh(sphere,new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:surface}))
    globe.position.set(x,y,z)
    globe.scale.setScalar(r)
    const halo=new T.Mesh(plane,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms,vertexShader:`
      varying vec2 q;
      void main(){
        q=position.xy*10.;
        vec4 wp=modelViewMatrix*vec4(0.,0.,0.,1.);
        wp.xy+=q*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*wp;
      }`,fragmentShader:flare
    }))
    halo.frustumCulled=false
    halo.renderOrder=3
    halo.position.copy(globe.position)
    halo.scale.setScalar(r)
    scene.add(globe,halo)
    return {globe,halo}
  })
  const ecliptic=(u:number)=>v(33*cos(u),-3.72+27.39*sin(u),-1.15+2*cos(u))
  const lace=new Batch()
  for(const j of [0,.26,-.24]){
    const line=Array.from({length:241},(_,i)=>ecliptic(i*PI/240).add(v(0,j,0)))
    lace.tube(line,j===0?.026:.009,4)
  }
  for(let i=0;i<=252;i++){
    const a=PI*i/252,p=ecliptic(a)
    if(i%9===0){
      lace.ball(p,.094)
      lace.tube(Array.from({length:19},(_,j)=>p.clone().add(v(.187*cos(j*tau/18),.187*sin(j*tau/18),0))),.015,4)
    }else lace.ball(p,.03)
    lace.tube([p.clone().add(v(0,.28,0)),p.clone().add(v(0,i%3===0?.463:.355,0))],.012,3)
  }
  lace.add(scene,new T.MeshBasicMaterial({color:new T.Color(2.41,1.17,.216)}))
  const trail=new T.BufferGeometry(),points:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let j=0;j<28;j++){
    for(let i=0;i<=84;i++){
      const t=i/84
      for(let k=0;k<2;k++){
        const ix=points.length/3
        points.push(j,t,k)
        uv.push(t,k)
        if(i&&k)indices.push(ix-3,ix-1,ix,ix-3,ix,ix-2)
      }
    }
  }
  trail.setIndex(indices);trail.setAttribute('position',new T.Float32BufferAttribute(points,3))
  trail.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const angle={value:1.32},drift={value:1}
  const feathers=new T.Mesh(trail,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{time:clock,mode,angle,drift,noiseTex:{value:tex}},
    vertexShader:`
    varying vec2 f;varying float phase;
    uniform float angle,time,drift;
    void main(){
      float j=position.x,t=position.y;
      phase=fract(j*.37876);
      float u=angle-t*(.24+phase*.418)*drift;
      float z=sin(j*3.77);
      float band=sin(5.*phase+t*(6.+z*5.)-time*1.2);
      float fringe=(position.z-.5)*(.34+.9*phase)*pow(1.-t,.81);
      float h=(z*1.07+band*(.45+t*.44)+fringe)*(1.-t*.57);
      vec3 p=vec3(33.*cos(u),-3.72+27.39*sin(u)+h,-1.15+2.*cos(u)+phase-.33);
      f=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    varying vec2 f;varying float phase;
    uniform float time,mode;uniform sampler2D noiseTex;
    void main(){
      vec4 n=texture2D(noiseTex,vec2(f.x*1.32-time*.159,phase+f.y*.052));
      float b=pow(max(0.,sin(3.14159*f.y)),3.);
      float alpha=(.26+.58*n.r)*pow(1.-f.x,1.55)*b;
      gl_FragColor=vec4(mix(vec3(1.,.037,.002),vec3(1.,.62,.096),phase)*(.88+n.g),alpha*.41);
      #include <colorspace_fragment>
    }`
  }))
  feathers.frustumCulled=false;feathers.renderOrder=2
  scene.add(feathers)
  const fire=new T.PointLight(0xffa33d,60,14,1.6)
  scene.add(fire)
  return (time:number,mood:number,hero:number,direction:number)=>{
    clock.value=time;mode.value=mood
    drift.value=direction*Math.min(1,Math.sqrt(4*hero*(1-hero))*1.39)
    const a=angle.value=.883+hero*1.37
    const p=ecliptic(a)
    const {globe,halo}=suns[9]
    globe.position.copy(p);halo.position.copy(p);fire.position.copy(p)
    fire.color.setHex(mood===1?0xff3711:0xffa33d)
    for(const {globe} of suns)globe.rotation.y=time*.06
  }
}
