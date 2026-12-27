import * as T from 'three'
import { Batch, V, Surface, canvasTexture, noise, random, std, mix, smooth } from './model'
import type { Weather } from './model'
import { crest, cliffZ } from './geology'
import { catchesSnow } from './model'

const rng=random(7992)
export function createPines(scene:T.Object3D){
  const b=new Batch(scene),bark=std(0xffffff),trunk=new T.CylinderGeometry(.67,1,1,8)
  const needles=canvasTexture(256,192,c=>{
    c.lineCap='round'
    // Each card carries a drawn pine spray with individual fascicles and a woody rachis.
    function twig(ax:number,ay:number,bx:number,by:number,level:number){
      const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len
      c.strokeStyle=level>0?'#655e43':'#596045';c.lineWidth=level>0?3:1.5
      c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo((ax+bx)/2+4,(ay+by)/2+3,bx,by);c.stroke()
      for(let j=0;j<150;j++){
        const u=rng(),side=rng()>.5?1:-1,p=(3+10*rng())*(.8+.2*(1-u)),advance=8+rng()*15
        const x=ax+u*dx,y=ay+u*dy
        c.lineWidth=.75+.85*rng()
        const color=['#50674e','#687e59','#7c8c63','#3e5845','#89916a'][Math.floor(rng()*5)]
        c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx/len*advance+nx*side*p,y+dy/len*advance+ny*side*p);c.stroke()
      }
      if(level)for(let k=1;k<=5;k++){ const u=.12+k*.139,l=(1.05-u)*72+9
        for(const side of [-1,1])twig(ax+dx*u,ay+dy*u,ax+dx*u+dx/len*32+nx*side*l,ay+dy*u+dy/len*32+ny*side*l,0)
      }
    }
    twig(23,156,220,51,1)
  })
  const foliage=catchesSnow(std(0xffffff,{map:needles,alphaTest:.24,side:T.DoubleSide,roughness:1}),.74)
  const leaf=new T.PlaneGeometry(1,1)
  const woodColor=[0x594e3c,0x695b45,0x716049]
  function segment(a:T.Vector3,e:T.Vector3,r:number){
    const v=e.clone().sub(a)
    b.put(trunk,bark,a.clone().lerp(e,.5),V(r,v.length()+.02,r),woodColor[Math.floor(rng()*3)],new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
  }
  function pine(x:number,y:number,z:number,h:number,lean:number){
    let last=V(x,y,z)
    const levels:T.Vector3[]=[last]
    for(let j=1;j<=7;j++){
      const u=j/7,p=V(x+h*(u*lean+.08*Math.sin(u*5)),y+h*u,z+.18*h*Math.sin(u*3.7))
      segment(last,p,h*(.031*(1-u)+.012));levels.push(p);last=p
    }
    for(const j of [2,4,6,7]){
      const root=levels[j-1],branches=j===7?3:3
      for(let k=0;k<branches;k++){
        const a=k/branches*Math.PI*2+j*1.27+rng()*.75
        const dir=V(Math.cos(a),0,Math.sin(a))
        const length=(.22+(1-j/8)*.59)*h*(.73+.57*rng())
        const bend=root.clone().addScaledVector(dir,length*.58).add(V(0,-.035*h,0))
        const end=bend.clone().addScaledVector(dir,length*.42).add(V(0,h*(.075+rng()*.046),0))
        segment(root,bend,h*.018*(1.3-j*.07));segment(bend,end,h*.012)
        for(let c=0;c<5;c++){
          const along=(c+.6)/5,p=bend.clone().lerp(end,along)
          const lateral=V(-dir.z,0,dir.x).multiplyScalar((c%2?1:-1)*h*.148)
          const tip=p.clone().add(lateral).add(V(0,h*.025,0));segment(p,tip,h*.006)
          for(let q=0;q<9;q++){
            const v=tip.clone().add(V((rng()-.5)*h*.245,(rng()-.5)*h*.036,(rng()-.5)*h*.215))
            const rotation=new T.Quaternion().setFromEuler(new T.Euler(-1.02-rng()*.43,Math.PI*2*rng(),(rng()-.5)*.36,'YXZ'))
            const sz=h*(.28+.16*rng())
            b.put(leaf,foliage,v,V(sz,sz*.77,1),[0xb6c7aa,0xd6d4ad,0xafc3b4,0x96b2a0][Math.floor(rng()*4)],rotation)
          }
        }
      }
    }
  }
  pine(-15.8,crest(-15.8)-.12,-1.6,3.45,-.31)
  pine(-12.6,crest(-12.6)-.15,-3.8,1.96,.11)
  pine(-.64,crest(-.64)-.09,-3.4,2.38,.22)
  pine(3.40,crest(3.4)-.49,-5.3,1.81,.13)
  pine(13.1,crest(13.1)-.15,-3.7,2.9,.22)
  pine(16.58,4.48,cliffZ(16.58,4.48)+.26,4.21,.43)
  pine(16.9,.31,1.8,3.34,-.16)
  pine(-15.8,3.1,cliffZ(-15.8,3.1)+.2,3.67,-.33)
  pine(-16.1,11.6,cliffZ(-16.1,11.6)+.21,2.75,-.26)
  pine(-4.4,3.15,cliffZ(-4.4,3.15)+.3,2.19,.24)
  pine(7.2,1.41,cliffZ(7.2,1.41)+.42,1.96,.27)
  for(let i=0;i<12;i++){
    const x=(i%2?1:-1)*(14.4+3.4*rng()),z=-.5+rng()*2
    pine(x,.3,z,1.07+rng()*1.01,(rng()-.5)*.55)
  }
  b.finish()
}
const shaderNoise=`
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return .53*n2(p)+.27*n2(p*2.09+6.1)+.13*n2(p*4.17+8.2)+.07*n2(p*8.37+9.1);}
`
const center=(x:number)=>5.02+1.04*Math.sin(x*.249+.4)+.22*Math.cos(.68*x)
const wide=(x:number)=>1.35+.36*Math.cos(x*.48)
export function createLandscape(scene:T.Scene,specimen:T.Group,renderer:T.WebGLRenderer){
  const t={value:0},night={value:0},snow={value:0},angle={value:0},ratio={value:1.8}
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{uTime:t,uNight:night,uSnow:snow,uAngle:angle,aspect:ratio},
    depthWrite:false,depthTest:false,fog:false,
    vertexShader:`varying vec2 screenUV; void main(){ screenUV=uv;gl_Position=vec4(position.xy,.9999,1.); }`,
    fragmentShader:`varying vec2 screenUV; uniform float uTime,uNight,uSnow,uAngle,aspect;${shaderNoise}
    void main(){
      vec2 uv=screenUV;float x=uv.x*aspect+uAngle;
      vec3 horizon=mix(vec3(.87,.627,.447),vec3(.55,.62,.64),uSnow);
      vec3 zenith=mix(vec3(.175,.295,.390),vec3(.32,.40,.46),uSnow);
      vec3 col=mix(horizon,zenith,smoothstep(.42,1.04,uv.y));
      float cloud=fb(vec2(x*2.5+uTime*.001,uv.y*21.5));
      col+=vec3(.123,.092,.070)*(cloud-.44);
      float sunDist=length(vec2((uv.x-.912)*aspect,uv.y-.689));
      float glow=exp(-sunDist*5.3)*(1.-uSnow);
      col+=vec3(.166,.118,.068)*glow;
      col=mix(col,col*vec3(.70,.83,.95),.54*(1.-uv.x)*(1.-uSnow));
      float veil=smoothstep(.46,.72,fb(vec2(x*3.8+uTime*.002,uv.y*26.+1.3)));
      col=mix(col,vec3(.86,.74,.62),veil*.30*(1.-uSnow)*smoothstep(.54,.76,uv.y));
      col=mix(col,vec3(1.0,.89,.67),(.62+.28*smoothstep(.36,.64,cloud))*(1.-smoothstep(.018,.020,sunDist))*(1.-uSnow));
      col=mix(col,mix(vec3(.141,.195,.255),vec3(.033,.067,.115),uv.y),uNight);
      float star=step(.998,hash21(floor(uv*vec2(960,740))))*smoothstep(.63,.90,uv.y);
      col+=vec3(star*.39*uNight);
      for(int i=0;i<7;i++){
        float layer=float(i), xx=x*(1.1+layer*.21)+layer*17.31;
        float ridge=.582-layer*.078+(.24+layer*.007)*(fb(vec2(xx*3.9,23.7+layer))-.36)+.074*sin(xx*3.4+layer)+.035*sin(xx*8.2);
        ridge += .047*fb(vec2(xx*7.6,layer*6.1));
        float inside=1.-smoothstep(ridge-.0016,ridge+.0016,uv.y);
        vec3 mountain=mix(vec3(.51,.534,.54),vec3(.077,.145,.196),layer/6.);
        mountain=mix(mountain,mix(vec3(.50,.56,.59),vec3(.19,.26,.30),layer/6.),uSnow);
        mountain=mix(mountain,mix(vec3(.112,.164,.217),vec3(.039,.073,.099),layer/6.),uNight);
        float depth=clamp((ridge-uv.y)*3.4,0.,.6);
        float ravine=fb(vec2(xx*18.+uv.y*11.,uv.y*15.4+layer));
        float fold=fb(vec2(xx*7.9+uv.y*9.,uv.y*8.+layer));
        float edge=fb(vec2(xx*41.+(1.-uv.y)*24.+fold*4.,uv.y*21.+layer));
        mountain+=(ravine-.50)*.135*(1.-uNight);
        mountain+=vec3(.095,.088,.079)*(edge-.48)*smoothstep(.0,.09,ridge-uv.y);
        mountain=mix(mountain,vec3(.61,.625,.63),.145*exp(-depth*6.)*(1.-uNight)*(1.-layer/7.));
        mountain+=vec3(.08,.083,.089)*depth*(1.-uNight*.75);
        col=mix(col,mountain,inside*.90);
      }
      float lowMist=fb(vec2(x*2.4-uTime*.0024,uv.y*28.))*.54+.46*fb(vec2(x*3.6+19.,uv.y*43.));
      float blanket=exp(-abs(uv.y-.28-.027*sin(x*2.)) * 11.);
      col=mix(col,vec3(.54,.59,.63),smoothstep(.34,.72,lowMist)*blanket*(.23-.17*uNight));
      float grain=(hash21(gl_FragCoord.xy)-.5)/255.;
      gl_FragColor=vec4(col+grain,1.);
    }`
  }))
  // The painted horizon moves much more slowly than the exhibit. Cache it at
  // its own spatial resolution so the mineral and timber surfaces retain full detail.
  const horizonScene=new T.Scene(),horizonCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  sky.frustumCulled=false;horizonScene.add(sky)
  const horizonTarget=new T.WebGLRenderTarget(1152,648,{depthBuffer:false,stencilBuffer:false})
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{horizon:{value:horizonTarget.texture}},depthWrite:false,depthTest:true,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.999999,1.);}',
    fragmentShader:'varying vec2 v;uniform sampler2D horizon;void main(){gl_FragColor=texture2D(horizon,v);}'
  }))
  backdrop.frustumCulled=false;backdrop.renderOrder=999;scene.add(backdrop)
  let cachedHorizon=''


  const shore=new Surface(),river=new Surface()
  const bank=(x:number,z:number)=>{
    const distance=Math.max(0,Math.abs(z-center(x))-wide(x))
    return V(x,.026+smooth(0,1.35,distance)*(.12+.62*noise(x*.56,z*.67))+.045*noise(x*2,z*2),z)
  }
  const tint=new T.Color()
  const nx=126,nz=33
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=-19.79+39.58*i/nx,x1=x+39.58/nx,z=-8.01+16.02*j/nz,z1=z+16.02/nz
    const val=noise(x*.91,z*1.14)
    tint.setRGB(.158+val*.12,.152+val*.094,.110+val*.06)
    shore.quad(bank(x,z),bank(x,z1),bank(x1,z1),bank(x1,z),tint)
  }
  shore.mesh(specimen,catchesSnow(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),.70))
  const waterP=(x:number,s:number)=>V(x,.115,center(x)+s*(wide(x)+.60))
  for(let i=0;i<154;i++){
    const x=-19.78+i*39.56/154,x1=x+39.56/154
    river.quad(waterP(x,-1),waterP(x,1),waterP(x1,1),waterP(x1,-1),new T.Color(0xffffff))
  }
  const water=river.mesh(specimen,new T.ShaderMaterial({
    uniforms:{uTime:t,uNight:night,uSnow:snow},side:T.DoubleSide,
    vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:`varying vec3 wp;uniform float uTime,uNight,uSnow;${shaderNoise}
    void main(){
      vec2 p=wp.xz;
      float flow=fb(vec2(p.x*.6-uTime*.18,p.y*2.1));
      float waves=sin(p.y*13.+3.5*sin(p.x*.81+uTime*.56)+flow*5.+uTime*1.3);
      float ripple=smoothstep(.73,.99,waves)*(.27+.73*fb(p*2.6));
      float glint=abs(sin(p.y*44.+6.*flow+uTime*2.1+p.x*2.5));
      vec3 base=mix(vec3(.19,.31,.30),vec3(.39,.46,.42),flow)+ripple*vec3(.15,.145,.12);
      base+=smoothstep(.959,.999,glint)*.11*flow;
      float light=0.;for(int i=0;i<5;i++){float px=-12.+float(i)*6.;light+=exp(-abs(p.x-px+waves*.21)*2.7)*(.24+ripple*.76);}
      base=mix(base,mix(vec3(.105,.166,.19),vec3(.31,.37,.4),flow)+ripple*.10,uSnow*.6);
      base=mix(base,vec3(.045,.098,.122)+ripple*.09,uNight);
      base+=vec3(.35,.167,.047)*light*(.2+uNight*.8);
      gl_FragColor=vec4(base,1.);
    }`
  }))
  water.castShadow=false
  // A thin bed of scree breaks up the outer banks.
  const pebbles=new Batch(specimen),pebble=new T.IcosahedronGeometry(1,0),stone=catchesSnow(std(0xffffff),.76)
  for(let i=0;i<1650;i++){
    const x=(rng()-.5)*39.1,z=center(x)+(rng()>.5?1:-1)*(wide(x)-.16+rng()*1.6)
    if(Math.abs(z)>7.98)continue
    const p=bank(x,z),s=.045+.19*rng()**2
    p.y+=.032;pebbles.put(pebble,stone,p,V(s*(1+rng()),s*.63,s),[0x888773,0x777964,0x958d76,0x797767,0x5a6459][i%5])
  }
  pebbles.finish(false)
  // Local fog wisps are textured with continuous multi-octave density.
  const mistTex=canvasTexture(256,128,c=>{
    const pixels=c.createImageData(256,128)
    for(let y=0;y<128;y++)for(let x=0;x<256;x++){
      const u=(x+0.5)/256,v=(y+.5)/128
      const edge=Math.max(0,1-((u-.5)*2)**2-((v-.5)*2)**2)
      const value=.55*noise(u*8,v*4)+.30*noise(u*23,v*11)+.15*noise(u*50,v*22)
      const i=(256*y+x)*4
      pixels.data[i]=216;pixels.data[i+1]=224;pixels.data[i+2]=225
      pixels.data[i+3]=Math.min(255,255*edge**1.62*Math.max(0,value-.23)*2.15)
    }
    c.putImageData(pixels,0,0)
  })
  const mistMat=new T.SpriteMaterial({map:mistTex,transparent:true,depthWrite:false,opacity:.35,color:0xbac8db})
  const mists=Array.from({length:15},(_,i)=>{
    const s=new T.Sprite(mistMat);s.scale.set(9.1+rng()*8.4,1.42+rng()*1.88,1);s.renderOrder=2;specimen.add(s)
    return {s,x:-20+i*2.9,y:.85+rng()*2.8,z:3.1+rng()*3.6}
  })
  const count=1580,flakes=new Float32Array(count*3)
  for(let i=0;i<count;i++){flakes[3*i]=(rng()-.5)*54;flakes[3*i+1]=rng()*33;flakes[3*i+2]=(rng()-.5)*24}
  const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(flakes,3))
  const flurries=new T.Points(fg,new T.ShaderMaterial({
    uniforms:{uTime:t},transparent:true,depthWrite:false,
    vertexShader:`uniform float uTime;varying float opacity;void main(){vec3 p=position;
      p.y=mod(position.y-uTime*(.54+.49*fract(position.x)) + 3300.,33.);
      p.x+=1.2*sin(uTime*.4+position.y*.8);p.z+=.5*cos(uTime*.6+position.x);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((49.+46.*fract(position.z))/max(-mv.z,1.),.8,3.4);opacity=.35+.45*fract(position.y);
    }`,
    fragmentShader:`varying float opacity;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.86,.9,.93,opacity*(1.-smoothstep(.16,.5,d)));}`
  }))
  flurries.frustumCulled=false;scene.add(flurries)
  return {update(weather:Weather,time:number,drift:number,yaw:number,aspect:number) {
    t.value=time;night.value=weather==='night'?1:0;snow.value=weather==='snow'?1:0
    angle.value=yaw*.45;ratio.value=aspect;flurries.visible=weather==='snow'
    const horizonTime=Math.floor(time*2)/2
    const key=[weather,horizonTime,yaw.toFixed(4),aspect.toFixed(4)].join('/')
    if(cachedHorizon!==key){
      cachedHorizon=key;t.value=horizonTime
      const targetHeight=Math.max(320,Math.min(1280,Math.round(1152/Math.max(.1,aspect))))
      if(horizonTarget.height!==targetHeight)horizonTarget.setSize(1152,targetHeight)
      const currentTarget=renderer.getRenderTarget(),shadowDirty=renderer.shadowMap.needsUpdate
      renderer.setRenderTarget(horizonTarget);renderer.render(horizonScene,horizonCamera)
      renderer.setRenderTarget(currentTarget);renderer.shadowMap.needsUpdate=shadowDirty;t.value=time
    }
    mistMat.opacity=weather==='night'?.27:weather==='snow'?.32:.54
    for(const [i,e] of mists.entries()){e.s.position.set(((e.x+22+drift*.15)%45+45)%45-22,e.y+.20*Math.sin(drift*.11+i),e.z)}
  }}
}
