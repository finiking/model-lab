import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {random,between} from './workshop'
import {mat,snowLevel,wetLevel} from './materials'
export type Climate='snow'|'sunset'|'rain'
function hash(x:number){const s=Math.sin(x*127.1+73.77)*43758.54;return s-Math.floor(s)}
function noise(x:number){const i=Math.floor(x),a=x-i,t=a*a*(3-2*a);return hash(i)*(1-t)+hash(i+1)*t}

export function horizon(canvas:HTMLCanvasElement,weather:Climate){
  const w=canvas.width=Math.min(2300,innerWidth*1.3),h=canvas.height=Math.min(1450,innerHeight*1.3),c=canvas.getContext('2d',{willReadFrequently:true})!
  const sunset=weather==='sunset',rain=weather==='rain'
  const grad=c.createLinearGradient(0,0,0,h)
  const colors=rain?['#0d151f','#233039','#454947','#202d32','#10191e']:
    sunset?['#1c222a','#67524c','#ba8154','#5e544c','#1b2328']:
    ['#101a2c','#353f56','#76717b','#394353','#111c29']
  ;[0,.31,.52,.67,1].forEach((v,i)=>grad.addColorStop(v,colors[i]));c.fillStyle=grad;c.fillRect(0,0,w,h)
  c.save();c.translate(w*.83,h*.45);c.scale(1.7,.64)
  const light=c.createRadialGradient(0,0,0,0,0,w*.48)
  light.addColorStop(0,rain?'rgba(160,158,143,.17)':sunset?'rgba(255,191,111,.75)':'rgba(226,176,126,.53)')
  light.addColorStop(.47,rain?'rgba(120,131,133,.08)':'rgba(191,151,125,.23)');light.addColorStop(1,'rgba(160,130,110,0)')
  c.fillStyle=light;c.fillRect(-w,-h,w*2,h*2);c.restore()
  const moonX=w*.866,moonY=h*(sunset?.37:.258),radius=h*(sunset?.027:.016)
  if(!rain){
    const g=c.createRadialGradient(moonX,moonY,radius*.8,moonX,moonY,radius*5)
    g.addColorStop(0,sunset?'rgba(255,197,116,.24)':'rgba(219,205,177,.14)');g.addColorStop(1,'rgba(220,202,174,0)')
    c.fillStyle=g;c.fillRect(moonX-radius*5,moonY-radius*5,radius*10,radius*10)
    const orb=c.createRadialGradient(moonX-radius*.45,moonY-radius*.36,0,moonX,moonY,radius*1.15)
    orb.addColorStop(0,sunset?'rgba(255,222,159,.90)':'rgba(233,227,206,.77)')
    orb.addColorStop(1,sunset?'rgba(255,211,142,.76)':'rgba(195,193,182,.52)')
    c.fillStyle=orb;c.beginPath();c.arc(moonX,moonY,radius,0,Math.PI*2);c.fill()
    if(!sunset){
      c.save();c.clip()
      for(let j=0;j<80;j++){
        const x=moonX+(hash(j+914)-.5)*radius*2,y=moonY+(hash(j+714)-.5)*radius*2
        c.fillStyle='rgba(115,126,130,.065)';c.beginPath();c.ellipse(x,y,radius*(.04+hash(j+731)*.19),radius*.11,hash(j)*3.14,0,6.283);c.fill()
      }c.restore()
    }
  }
  // Broken cloud veils, followed by five independently shaped ridges in aerial perspective.
  for(let i=0;i<95;i++){
    const x=hash(i+417)*w,y=(.19+.33*hash(i+120))*h,ww=(.04+hash(i+711)*.25)*w
    c.save();c.translate(x,y);c.scale(1,.035+hash(i+23)*.045)
    const g=c.createRadialGradient(0,0,0,0,0,ww);g.addColorStop(0,i%3?'rgba(223,198,169,.055)':'rgba(27,38,52,.07)');g.addColorStop(1,'rgba(48,52,65,0)')
    c.fillStyle=g;c.fillRect(-ww,-ww,ww*2,ww*2);c.restore()
  }
  for(let layer=0;layer<5;layer++){
    const heightAt=(u:number)=>{
      const k=layer*30.7,n=.51*noise(u*6+k)+.26*noise(u*16+k)+.12*noise(u*39+k)+.064*noise(u*89+k)+.033*noise(u*215+k)+.013*noise(u*610+k)
      return (.52+layer*.058-n*(.135+layer*.006)+.025*Math.sin(u*5.4+k))*h
    }
    c.save();c.beginPath();c.moveTo(-1,h)
    for(let x=0;x<=w+2;x+=2)c.lineTo(x,heightAt(x/w))
    c.lineTo(w,h);c.closePath();c.clip()
    const palette=sunset?['#ab9280','#94867b','#777574','#525d63','#36484f']:rain?['#535957','#465050','#36464b','#2c3e48','#25343e']:['#7c7c7d','#68717a','#586774','#405563','#304350']
    const g=c.createLinearGradient(0,heightAt(.6)-h*.05,0,heightAt(.63)+h*.15)
    g.addColorStop(0,palette[layer]);g.addColorStop(1,sunset?'#8b7c72':rain?'#414c51':'#69747c');c.fillStyle=g;c.fillRect(0,0,w,h)
    // Subordinate spurs share the silhouette and fade into the valley haze.
    for(let j=0;j<530;j++){
      const u=j/529,yy=heightAt(u),xx=u*w,dx=(heightAt(u+.0009)-yy)*6
      const reach=(.015+.045*hash(j+layer))*h
      c.beginPath();c.moveTo(xx,yy-1);c.bezierCurveTo(xx+dx+1,yy+reach*.35,xx+dx+reach*.31,yy+reach*.6,xx+dx+reach*.25,yy+reach)
      c.lineWidth=1+hash(j+2)*2.5;c.strokeStyle=dx>0?'rgba(208,196,174,.010)':'rgba(32,46,58,.015)';c.stroke()
    }
    c.restore()
  }
  const mist=c.createLinearGradient(0,.51*h,0,.95*h)
  mist.addColorStop(0,'rgba(21,29,38,0)');mist.addColorStop(.45,'rgba(21,30,38,.47)');mist.addColorStop(1,'rgba(14,23,31,.97)');c.fillStyle=mist;c.fillRect(0,h*.50,w,h*.5)
  const left=c.createLinearGradient(0,0,w*.80,0)
  left.addColorStop(0,'rgba(12,20,30,.94)');left.addColorStop(.26,'rgba(13,21,30,.83)');left.addColorStop(.63,'rgba(15,23,31,.18)');left.addColorStop(1,'rgba(15,22,29,0)')
  c.fillStyle=left;c.fillRect(0,0,w,h)
  const vignette=c.createLinearGradient(0,0,0,h)
  vignette.addColorStop(0,'rgba(10,17,25,.72)');vignette.addColorStop(.17,'rgba(10,17,25,0)');vignette.addColorStop(.76,'rgba(10,17,25,0)');vignette.addColorStop(1,'rgba(9,16,22,.70)')
  c.fillStyle=vignette;c.fillRect(0,0,w,h)
  // Film-grain amplitude stays below three display levels.
  const pixels=c.getImageData(0,0,w,h)
  let grain=39173
  for(let k=0;k<pixels.data.length;k+=4){grain=(Math.imul(grain,1664525)+1013904223)>>>0;const d=grain/1073741824-2;pixels.data[k]+=d;pixels.data[k+1]+=d;pixels.data[k+2]+=d}
  c.putImageData(pixels,0,0)
}
export function atmosphere(scene:T.Scene,renderer:T.WebGLRenderer,tower:T.Group){
  // A low-resolution HDR light field gives lacquer, brass and glazed clay broad reflections.
  const ew=128,eh=64,envData=new Uint16Array(ew*eh*4)
  const warm=new T.Vector3(-.62,.45,-.58).normalize(),cool=new T.Vector3(.74,.48,.32).normalize()
  for(let y=0;y<eh;y++)for(let x=0;x<ew;x++){
    const a=(x/ew-.5)*Math.PI*2,b=(y/eh-.5)*Math.PI
    const d=new T.Vector3(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b))
    const upper=Math.max(0,d.y),rim=Math.pow(Math.max(0,warm.dot(d)),16)*2.8,box=Math.pow(Math.max(0,cool.dot(d)),7)*.68
    const vals=[.12+upper*.31+rim+box*.68,.12+upper*.37+rim*.72+box*.86,.13+upper*.48+rim*.43+box,1]
    vals.forEach((v,j)=>envData[(y*ew+x)*4+j]=T.DataUtils.toHalfFloat(v))
  }
  const env=new T.DataTexture(envData,ew,eh,T.RGBAFormat,T.HalfFloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  const pmrem=new T.PMREMGenerator(renderer),reflected=pmrem.fromEquirectangular(env)
  scene.environment=reflected.texture;scene.environmentIntensity=.52;pmrem.dispose();env.dispose()

  const hemi=new T.HemisphereLight('#d4e6ff','#a17756',1.37)
  const key=new T.DirectionalLight('#ffda97',3.4);key.position.set(-9,17,11);key.castShadow=true
  key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-16;key.shadow.camera.right=16
  key.shadow.camera.top=19;key.shadow.camera.bottom=-15;key.shadow.camera.near=.5;key.shadow.camera.far=70
  key.shadow.normalBias=.023;key.shadow.bias=-.00025;key.shadow.radius=2
  const rim=new T.DirectionalLight('#ffd99d',2.0);rim.position.set(6,9,-12)
  const fill=new T.DirectionalLight('#b1c9e2',.7);fill.position.set(14,6,6)
  scene.add(hemi,key,rim,fill)
  tower.traverse(object=>object.layers.enable(2))
  for(const light of [hemi,key,rim,fill])light.layers.enable(2)
  const lanternLights:T.PointLight[]=[]
  for(let side=0;side<4;side++){
    const a=Math.PI*side/2
    const light=new T.PointLight('#ffa350',2.5,3.8,2);light.layers.enable(2)
    light.position.set(Math.sin(a)*4.39,4.67,Math.cos(a)*4.39)
    tower.add(light);lanternLights.push(light)
  }
  // The model cuts off most of the real moat. A second, tower-only reflection
  // compresses that far-water image into the visible strip beside the rampart.
  const farWater=new T.WebGLRenderTarget(512,320,{type:T.HalfFloatType,depthBuffer:true})
  const bankCamera=new T.OrthographicCamera(-8.8,8.8,5.3,-5.3,.2,90);bankCamera.layers.set(2)
  let previousBearing=Infinity

  const waterShader={
    name:'ImperialMoat',
    uniforms:{tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},color:{value:new T.Color()},uTime:{value:0},uRain:{value:0},uDusk:{value:0},uElevation:{value:null},uRight:{value:new T.Vector2(1,0)},uAssembled:{value:1}},
    vertexShader:`uniform mat4 textureMatrix;varying vec4 vMirror;varying vec3 vWorld;
      void main(){vMirror=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform float uTime,uRain,uDusk,uAssembled;uniform sampler2D uElevation;uniform vec2 uRight;varying vec4 vMirror;varying vec3 vWorld;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 p=vWorld.xz;
        float t=uTime*.65;
        float waves=sin(p.y*10.+p.x*1.4+t*1.3+sin(p.x*2.1-t))*.44+sin(p.y*22.-p.x*.9-t*1.8)*.23+sin(p.y*39.+p.x*2.+t)*.12;
        vec2 cell=floor(p*2.1),q=fract(p*2.1)-vec2(.24+.52*hash(cell),.24+.52*hash(cell+17.));
        float age=fract(t*(.24+uRain*.9)+hash(cell+3.));
        float ring=exp(-abs(length(q)-age*.57)*39.)*(1.-age);
        vec2 n=vec2(waves*.0032,(waves+.5*ring*uRain)*.010);
        vec2 uv=vMirror.xy/max(vMirror.w,.0001);
        vec4 reflection=texture2D(tDiffuse,clamp(uv+n,vec2(.001),vec2(.999)));
        vec3 sky=mix(vec3(.073,.124,.155),vec3(.23,.175,.127),uDusk)*(.84+.15*sin(p.x*.6+p.y*.3));
        vec3 water=mix(sky,reflection.rgb,reflection.a*.79)*vec3(.72,.87,.90);
        float bank=max(abs(p.x)-7.04,abs(p.y+.32)-5.05);
        vec2 scenery=vec2(.5+dot(p,uRight)/17.6+n.x*2.0,.12+bank*.28+n.y*2.1);
        vec4 palace=texture2D(uElevation,clamp(scenery,vec2(.001),vec2(.999)));
        float haze=smoothstep(.05,.4,bank)*(1.-smoothstep(2.6,3.6,bank))*palace.a*.50*uAssembled;
        water=mix(water,palace.rgb*vec3(.60,.55,.48),haze);
        float threads=smoothstep(.54,.80,waves)*(.3+.7*hash(floor(p*vec2(1.8,5.3))));
        water+=vec3(.20,.22,.22)*threads*(.6+.4*sin(p.x*.34))+vec3(.13,.17,.18)*ring*(.17+uRain*.70);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }
  const water=new Reflector(new T.PlaneGeometry(19.89,14.72),{shader:waterShader,textureWidth:1024,textureHeight:768,clipBias:.001,multisample:0})
  water.rotation.x=-Math.PI/2;water.position.y=-.105;scene.add(water)
  const uniforms=(water.material as T.ShaderMaterial).uniforms
  uniforms.uElevation.value=farWater.texture
  const count=1800,seeds=new Float32Array(count*3),extra=new Float32Array(count)
  for(let i=0;i<count;i++){seeds[i*3]=between(-22,22);seeds[i*3+1]=between(0,28);seeds[i*3+2]=between(-18,18);extra[i]=random()}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(seeds,3));g.setAttribute('seed',new T.BufferAttribute(extra,1))
  const particles=new T.Points(g,new T.ShaderMaterial({
    uniforms:{t:{value:0},rain:{value:0},dpr:{value:Math.min(devicePixelRatio,1.75)}},transparent:true,depthWrite:false,
    vertexShader:`uniform float t,rain,dpr;attribute float seed;varying float vSeed;varying float vRain;
      void main(){vec3 p=position;float speed=mix(.38+seed*.70,8.+seed*3.,rain);p.y=mod(p.y-t*speed,28.)-1.;
      p.x+=mix(sin(t*.42+seed*34.+p.y*.21)*.65,-p.y*.10,rain);p.z+=sin(t*.23+seed*20.)*.24;
      vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
      gl_PointSize=clamp((29.+seed*139.)/max(5.,-m.z),.9,6.3)*dpr*(1.+rain*1.4);vSeed=seed;vRain=rain;}`,
    fragmentShader:`varying float vSeed,vRain;void main(){vec2 p=gl_PointCoord-.5;p.x=(p.x+p.y*.15*vRain)*(1.+5.*vRain);
      float a=1.-smoothstep(.13,.50,length(p));gl_FragColor=vec4(.77,.83,.86,a*(.20+vSeed*.52)*(1.-vRain*.35));}`
  }));particles.frustumCulled=false;scene.add(particles)
  function climate(c:Climate){
    const rain=c==='rain',sun=c==='sunset'
    previousBearing=Infinity
    for(const lamp of lanternLights)lamp.intensity=rain?7.6:sun?1.1:4.5
    snowLevel.value=c==='snow'?1:0;wetLevel.value=rain?1:0
    key.color.set(sun?'#ffbf79':rain?'#a0b5db':'#f5dfc6');key.intensity=sun?3.2:rain?.88:2.18
    rim.color.set(sun?'#ffbb6d':rain?'#c4d2ef':'#ffd6a2');rim.intensity=sun?2.7:rain?1.7:1.9
    hemi.intensity=rain?.70:.97;fill.intensity=rain?.55:.71;scene.environmentIntensity=rain?.42:.52
    mat.paper.emissiveIntensity=rain?1.30:.53;particles.visible=!sun
    particles.material.uniforms.rain.value=rain?1:0
    uniforms.uRain.value=rain?1:0;uniforms.uDusk.value=sun?1:0
  }
  return {climate,update(t:number,pulse:number,progress:number,bearing:number){
    uniforms.uTime.value=t;particles.material.uniforms.t.value=t;mat.lamp.emissiveIntensity=1.45+.10*Math.sin(t*1.53)+pulse*.72
    uniforms.uAssembled.value=1-progress
    lanternLights.forEach((lamp,i)=>{
      const a=i*Math.PI/2;lamp.position.set(Math.sin(a)*(4.39+.84*progress),4.67+3.25*progress,Math.cos(a)*(4.39+.84*progress))
    })
    if(progress<.01&&Math.abs(bearing-previousBearing)>.025){
      bankCamera.position.set(Math.sin(bearing)*37,8.7,Math.cos(bearing)*37);bankCamera.lookAt(0,7.22,0)
      uniforms.uRight.value.set(Math.cos(bearing),-Math.sin(bearing))
      const oldTarget=renderer.getRenderTarget()
      renderer.setRenderTarget(farWater);renderer.clear();renderer.render(scene,bankCamera);renderer.setRenderTarget(oldTarget)
      previousBearing=bearing
    }
  }}
}
