import * as T from 'three'
import {v,Batch,rng,tau,cos,sin,pow,abs,noiseMap} from './art'

export function cloudTexture(){
  const side=512, p=new Uint8Array(side*side*4)
  const n=noiseMap(8,157),m=noiseMap(32,713)
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const a=i/side,b=j/side,k=(i+side*j)*4
    let f=0,g=0
    for(let l=0;l<6;l++){
      const scale=8*(1<<l)
      f+=n(a*scale,b*scale)*pow(.52,l)
      g+=abs(m(a*scale*4,b*scale*4)-.5)*pow(.55,l)
    }
    p[k]=Math.min(255,f*128);p[k+1]=Math.min(255,g*294);p[k+2]=255*m(a*32,b*32);p[k+3]=255
  }
  const tex=new T.DataTexture(p,side,side)
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

const skyFrag=`
  uniform float time,mode;
  uniform sampler2D noiseTex;
  varying vec3 dir;
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float stars(vec2 uv,float n){
    vec2 p=floor(uv*n),f=fract(uv*n)-.5;
    float s=hash(p);
    vec2 d=f-.72*vec2(hash(p+2.),hash(p-2.))+.36;
    return step(.96,s)*exp(-146.*dot(d,d))*(.4+.6*pow(hash(p+1.),3.))*(.7+.3*sin(time*1.6+s*500.));
  }
  void main(){
    vec3 ray=normalize(dir);
    float st=step(1.5,mode),ec=step(.5,mode)-st;
    float h=ray.y;
    vec2 uv=vec2(atan(ray.x,-ray.z),h);
    float side=exp(-pow(abs(uv.x-.22)*1.92,2.));
    vec3 zenith=mix(vec3(.004,.022,.067),vec3(.002,.008,.045),st);
    vec3 horizon=mix(vec3(.135,.34,.39),vec3(.076,.22,.475),st);
    vec3 dusk=vec3(1.22,.42,.115);
    if(ec>.5){zenith=vec3(.033,.008,.033);horizon=vec3(.5,.092,.054);dusk=vec3(1.18,.166,.026);}
    vec3 air=mix(horizon,zenith,smoothstep(-.05,.283,h));
    vec3 amb=mix(vec3(.02,.078,.132),vec3(.011,.045,.153),st);
    amb=mix(amb,vec3(.057,.009,.026),ec);
    float glow=exp(-abs(h+.038)*11.)*(.13+.87*side);
    air=mix(air,dusk,glow*(1.-st));
    air+=amb*(1.-smoothstep(-.03,.28,h))*.36;
    vec2 s=uv*vec2(.86,2.44)+vec2(time*.0007,0.);
    float a=texture2D(noiseTex,s*.62).r;
    vec4 cl=texture2D(noiseTex,s+vec2(.14*a,.087*a));
    float f=.68*a+.32*cl.r+.057*cl.g;
    float cloud=smoothstep(.412,.695,f+max(0.,.05-h))*.86;
    vec3 lit=mix(amb*.65,vec3(1.26,.67,.35),glow*.85);
    lit=mix(lit,vec3(.032,.081,.225),st);
    lit=mix(lit,vec3(.122,.025,.033),ec);
    vec3 billow=mix(lit,amb*.45,smoothstep(.52,.88,f));
    billow+=dusk*pow(glow,1.3)*smoothstep(.3,.53,f)*(1.-smoothstep(.48,.62,f))*(1.-st);
    vec3 col=mix(air,billow,cloud);
    col+=vec3(.1,.31,.63)*st*smoothstep(.46,.74,cl.g)*cloud*.65;
    vec2 galaxy=vec2(uv.x+uv.y*.34,uv.y-uv.x*.29);
    float neb=texture2D(noiseTex,galaxy*vec2(.62,2.91)).r;
    col+=pow(neb,3.)*st*exp(-abs(galaxy.y-.18)*6.)*vec3(.23,.39,.86);
    float spark=stars(uv,93.)+.23*stars(uv,210.);
    col+=vec3(.86,1.05,1.42)*spark*(.82+3.*st)*smoothstep(-.1,.28,h);
    col+=dusk*(.13+.18*side)*exp(-abs(h+.038)*13.)*(1.-st);
    float wisps=texture2D(noiseTex,uv*vec2(.82,3.43)+vec2(time*.0007,.7)).r;
    float height=h+.028+.061*sin(uv.x*8.)-.075*side;
    float layer=smoothstep(.42,.58,wisps)*exp(-abs(height)*9.);
    col=mix(col,amb*.68,.74*layer);
    col+=vec3(1.7,.614,.191)*(1.-st)*exp(-abs(height)*14.)*exp(-abs(wisps-.451)*22.)*(.18+.82*side);
    col+=vec3(.06,.28,.42)*exp(-abs(h-.11)*13.)*pow(cl.g,1.8)*(1.-ec)*.57;
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function createWorld(scene:T.Scene,tex:T.Texture,metal:T.MeshStandardMaterial){
  const rand=rng(71891),s=()=>2*rand()-1
  const uniforms={time:{value:0},mode:{value:0},noiseTex:{value:tex}}
  const sky=new T.Mesh(new T.SphereGeometry(280,56,40),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:skyFrag
  }))
  sky.frustumCulled=false;sky.renderOrder=-99
  scene.add(sky)
  const ridges=new Batch(),reef=new Batch(),n=noiseMap(64,27),needles=new Batch()
  const pineRand=rng(609),forest=new Batch()
  function copse(p:T.Vector3,far:boolean,scale:number){
    const b=far?forest:needles
    const w=far?.93:.7
    for(let i=0;i<(far?5:3);i++){
      const base=p.clone().add(v((pineRand()-.5)*w*.62,-.14-pineRand()*.32,(pineRand()-.5)*w*.62))
      const h=(.36+.88*pineRand())*scale,bend=.44*(pineRand()-.5)
      const tint=new T.Color(far?0x0f2432:0x174036).multiplyScalar(.49+.77*pineRand())
      const top=base.clone().add(v(bend*h,h,0))
      for(let j=0;j<3;j++){
        const center=base.clone().lerp(top,j*.217)
        const apex=b.point(center.clone().lerp(top,j===2?1:.61),0,0,tint)
        for(let k=0;k<5;k++){
          const a=tau*k/4
          const r=h*(.21-j*.038)
          const ix=b.point(center.clone().add(v(cos(a)*r,pineRand()*.11*h,sin(a)*r)),0,0,tint)
          if(k)b.tri(apex,ix,ix-1)
        }
      }
    }
  }
  function crag(x:number,z:number,height:number,w:number,d:number,far:boolean){
    const p=v(x,-1.4,z),a=rand()*tau,jag=rand()*45,slant=s()*.54
    const steps=far?13:8,cols=far?16:10
    const b=far?ridges:reef
    for(let j=0;j<=steps;j++){
      const t=j/steps
      for(let i=0;i<=cols;i++){
        const u=tau*(i%cols)/cols,dx=cos(u),dz=sin(u)
        const rib=n(dx*4+jag,dz*4+jag+t*3)
        const r=(.74+rib*.67+.17*sin(jag+u*7))*pow(1-t,far?.354:.56)
        const q=v((dx*r+t*slant+.093*sin(7*t+jag))*w,(height+1.4)*t+(.94*rib-.42)*(far?height*.19:.99)*(1-t*t),dz*d*r)
        q.applyAxisAngle(v(0,1,0),a).add(p)
        if(far&&height>6&&Math.hypot(x,z)<76&&j>=steps-4&&i<cols&&pineRand()<.113)copse(q.clone().lerp(v(x,q.y,z),.07),true,.88)
        if(!far&&height>1.32&&Math.hypot(x,z)>12&&j>=steps-3&&i<cols&&pineRand()<.105)copse(q.clone().lerp(v(x,q.y,z),.12),false,.54)
        const color=new T.Color(far?0x1a3746:0x324448).multiplyScalar(.43+rib*1.4+.35*t)
        const ix=b.point(q,i/cols,t,color)
        if(i&&j){b.tri(ix-cols-2,ix,ix-cols-1);b.tri(ix-cols-2,ix-1,ix)}
      }
    }
  }
  for(let j=0;j<3;j++){
    for(let i=0;i<44;i++){
      const a=tau*(i+s()*.26)/44,r=54+j*34+s()*10
      const h=3+rand()*9+(j*4+13*pow(abs(sin(a*5.4)),5))*(.18+.82*rand())
      const x=sin(a)*r,z=-cos(a)*r
      crag(x,z,h,3.2+j*2+rand()*4,4+rand()*3,true)
      for(let k=0;k<2;k++)crag(x+s()*7,z+s()*6,h*(.32+rand()*.66),1.72+rand()*2,3+rand()*2,true)
    }
  }
  const mountainMat=new T.ShaderMaterial({
    uniforms,vertexColors:true,vertexShader:`
    varying vec3 tint,wp,norm;
    void main(){ wp=position;norm=normal;tint=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform float mode;
    uniform sampler2D noiseTex;
    varying vec3 tint,wp,norm;
    void main(){
      float st=step(1.5,mode),ec=step(.5,mode)-st;
      float far=length(wp.xz);
      vec3 haze=mix(vec3(.13,.323,.361),vec3(.027,.126,.266),st);
      haze=mix(haze,vec3(.336,.08,.072),ec);
      vec3 rim=mix(vec3(.65,.379,.154),vec3(.1,.36,.64),st);
      vec3 sun=normalize(vec3(.16,.34,-1.));
      float t=dot(normalize(norm),sun);
      float w=exp(-abs(wp.x/far-.12)*2.8);
      float atmo=1.-exp(-max(0.,far-40.)*.009);
      atmo=mix(atmo,.94,exp(-max(wp.y,0.)*.18));
      vec2 u=vec2(atan(wp.x,wp.z)*11.,wp.y*.023);
      vec3 rock=texture2D(noiseTex,u+vec2(wp.y*.003,wp.x*.005)).rgb;
      vec3 vine=texture2D(noiseTex,u*2.8+rock.r*.04).rgb;
      vec3 col=tint*(.72+t*.49)*(.71+.82*rock.g);
      col+=vec3(.048,.063,.085)*smoothstep(.57,.84,rock.r*.8+vine.r*.52);
      atmo=clamp(atmo*.78+.20*rock.r,0.,.89);
      col+=rim*pow(max(t,0.),2.)*.24;
      col=mix(col,haze,atmo);
      col+=rim*atmo*(.04+.36*w)*(1.-st);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  ridges.add(scene,mountainMat)
  forest.add(scene,mountainMat)
  for(let j=0;j<154;j++){
    const a=j*2.4,r=rand()*6.39
    crag(cos(a)*r,sin(a)*r,Math.max(.15,2.24+rand()*1.33-r*.39),.51+rand()*.77,.62+rand()*.48,false)
  }
  for(const [x,z,h] of [[-21.7,9,3.9],[24,7,3.6],[-29,-8,7.5],[29,-13,6],[-16,-16,3.5],[16,-24,5],[-31,12,5],[35,19,8],[-20,30,5],[24,33,4]]){
    for(let j=0;j<27;j++){
      const a=j*2.4,r=rand()*4.8
      crag(x+cos(a)*r,z+sin(a)*r,Math.max(.03,h*(.55+rand()*.64)-r*1.25),.6+rand()*1.46,.79+rand()*1.17,false)
    }
  }
  const rockMat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.89,metalness:.18,normalMap:metal.normalMap,normalScale:new T.Vector2(.22,.22)})
  reef.add(scene,rockMat,true)
  needles.add(scene,new T.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true,side:T.DoubleSide}))

  // Billowing banks of steam. Each layer has an independent turbulent contour.
  const clouds=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
    varying vec2 vUv;
    varying vec3 wp;
    varying float alpha;
    uniform float time;
    void main(){
      vUv=uv;
      wp=instanceMatrix[3].xyz;
      float phase=wp.x+wp.z;
      vec2 scale=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
      alpha=instanceMatrix[2].z;
      vec4 mv=viewMatrix*vec4(wp,1.);
      mv.xy+=(position.xy+vec2(.033*sin(time*.145+phase),.068*cos(time*.15+phase)))*scale;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    varying vec2 vUv;
    varying vec3 wp;
    varying float alpha;
    uniform sampler2D noiseTex;
    uniform float time,mode;
    void main(){
      float st=step(1.5,mode),ec=step(.5,mode)-st;
      vec2 u=vUv*2.-1.;
      vec2 p=vUv*vec2(.67,.44)+wp.xz*.123;
      vec4 a=texture2D(noiseTex,p+vec2(time*.004,-time*.003));
      vec4 b=texture2D(noiseTex,p*.72+vec2(a.g*.066+time*.003,time*.002));
      float shape=1.-dot(u,u)+1.44*(a.r-.5)+.78*(b.r-.5);
      float opacity=smoothstep(.22,1.31,shape)*(1.-smoothstep(.74,1.,dot(u,u)));
      float shade=smoothstep(-.61,.99,u.y+.73*(a.g-.55)+.38*(b.g-.5));
      float hot=exp(-abs(wp.x-7.)*.043);
      vec3 glow=mix(vec3(.36,.564,.622),vec3(1.26,.645,.246),hot);
      vec3 base=vec3(.061,.155,.207);
      if(st>.5){base=vec3(.02,.07,.162);glow=vec3(.13,.56,.863);}
      if(ec>.5){base=vec3(.114,.04,.066);glow=vec3(.654,.187,.073);}
      vec3 col=mix(base,glow,shade*.91);
      gl_FragColor=vec4(col,alpha*opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }),330)
  let ci=0
  function cloud(x:number,y:number,z:number,w:number,h:number,opacity:number){
    clouds.setMatrixAt(ci++,new T.Matrix4().makeScale(w,h,opacity).setPosition(x,y,z))
  }
  for(let j=0;j<166;j++){
    const a=j*2.4,r=27+rand()*23
    cloud(cos(a)*r,rand()*7.2-1,sin(a)*r,13+rand()*24,2+rand()*9,.24+rand()*.65)
  }
  for(let j=0;j<60;j++){
    const a=j*2.4,r=9+rand()*14
    cloud(cos(a)*r,1+rand()*2.46,-abs(sin(a)*r),6+rand()*12,1.3+rand()*3.9,.17+rand()*.45)
  }
  for(let j=0;j<76;j++){
    const a=j*2.4,r=5+rand()*10
    cloud(cos(a)*r,.32+rand()*1.21,sin(a)*r,2+rand()*7,.52+rand()*2.3,.16+rand()*.39)
  }
  clouds.count=ci;clouds.frustumCulled=false;clouds.renderOrder=1
  scene.add(clouds)
  // Windblown fire seeds.
  const stars=new T.BufferGeometry()
  stars.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:7200},()=>rand()),3))
  const motes=new T.Points(stars,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float time;varying float a;
    void main(){
      float t=fract(position.y+time*(.009+.02*position.x));
      float ang=6.283*position.z+time*.023;
      float r=pow(position.x,.79)*19.+.6;
      vec3 p=vec3(cos(ang)*r,22.*t,sin(ang)*r*.7);
      p.x+=sin(t*11.+position.z*21.);
      vec4 mv=viewMatrix*vec4(p,1.);
      a=(.53+.47*sin(time*2.+position.z*142.))*sin(3.14159*t);
      gl_PointSize=clamp((61.+140.*pow(position.z,5.))/-mv.z,1.,9.);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    varying float a;uniform float mode;
    void main(){
      float d=length(gl_PointCoord-.5);
      vec3 col=mode>1.5?vec3(.18,.77,1.):vec3(1.,.56,.127);
      gl_FragColor=vec4(col,a*exp(-d*d*21.));
      #include <colorspace_fragment>
    }`
  }))
  motes.frustumCulled=false;motes.renderOrder=4;scene.add(motes)
  return (time:number,mood:number)=>{uniforms.time.value=time;uniforms.mode.value=mood}
}
