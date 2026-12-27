import * as T from 'three'
import {random} from './materials'
import {type FlowRoute} from './engine'
import {type P,v,TAU} from './geometry'
export const cells=6
export type Weather='staticfire'|'chilldown'|'thermal'

export function makePlume(parent:T.Group){
  const geometry=new T.BoxGeometry(2.18,1,2.18);geometry.translate(0,-.5,0)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uRay:{value:new T.Vector3()},uTime:{value:0},uDrive:{value:1},uHot:{value:0}},
    vertexShader:`varying vec3 vLocal;void main(){vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
    varying vec3 vLocal;uniform vec3 uRay;uniform float uTime,uDrive,uHot;
    const float PI=3.14159265;
    float sq(float x){return x*x;}
    void main(){
      vec3 d=normalize(uRay);
      vec3 safeDir=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))*max(abs(d),vec3(.0001));
      vec3 limit=mix(vec3(-1.09,-1.,-1.09),vec3(1.09,0.,1.09),step(vec3(0.),d));
      vec3 hit=(limit-vLocal)/safeDir;
      float stepLen=min(2.6,max(.0,min(hit.x,min(hit.y,hit.z))))/52.;
      vec3 light=vec3(0.);
      for(int i=0;i<52;i++){
        vec3 p=vLocal+d*((float(i)+.5)*stepLen);float s=clamp(-p.y,0.,1.);
        float end=(1.-smoothstep(.90,1.,s)),f=6.0*s+.52;
        float wob=.017*sin(uTime*3.1+f*1.7)*(.15+.85*s);
        float phase=fract(f+wob);
        float diamond=1.-abs(2.*phase-1.);
        vec2 axis=vec2(.014*sin(s*9.-uTime*2.5),.009*sin(s*13.+uTime*1.5))*s;
        float r=length(p.xz-axis);
        float taper=(1.-.70*s);
        float envelope=.74*(1.-.62*s)+.042*sin(PI*2.*s);
        float vel=.55+.45*sin(19.*p.x+9.*p.z+s*67.-uTime*7.);
        float twist=7.*atan(p.z,p.x+.00001)+s*18.-uTime*3.1;
        float streak=.5+.5*sin(twist+.78*sin(11.*p.y+uTime*2.2));
        float skin=exp(-sq((r-envelope*(.82+.037*vel))/.107))*(.36+.35*vel+.38*streak);
        float rim=1.-clamp(abs(dot(p.xz-axis,d.xz))/max(.002,r),0.,1.);
        skin*=.57+.69*rim;
        float volume=exp(-sq(r/max(.035,envelope*.72))*1.65);
        float jetR=taper*(.067+.304*diamond);
        float shock=exp(-sq((r-jetR)/(.031+.017*(1.-s))));
        float inner=exp(-sq(r/max(.033,jetR*.75))*1.5);
        float node=exp(-sq(min(phase,1.-phase)/.092))*exp(-sq(r/max(.045,.245*taper)));
        float spine=exp(-sq(r/max(.034,.098*taper)));
        float start=.81+.19*smoothstep(0.,.025,s);
        vec3 outer=mix(vec3(.195,.095,.87),vec3(.57,.098,.42),uHot);
        vec3 wall=mix(vec3(.36,.38,1.12),vec3(1.,.33,.075),uHot);
        vec3 core=mix(vec3(.86,.91,1.07),vec3(1.0,.75,.36),uHot);
        vec3 emission=outer*(.92*skin+.29*volume)+wall*(1.49*shock+.60*inner)+core*(3.75*node+.72*spine);
        light+=emission*stepLen*end*start*(1.-.29*s);
      }
      light*=uDrive;
      float energy=max(light.r,max(light.g,light.b));
      if(energy<.002)discard;
      vec3 mapped=1.-exp(-light*1.43);
      gl_FragColor=vec4(mapped,1.);
    }`
  })
  const mesh=new T.Mesh(geometry,mat);mesh.position.y=-1.595;mesh.renderOrder=3;parent.add(mesh)
  const throatGeometry=new T.LatheGeometry(Array.from({length:22},(_,i)=>{const f=i/21;return new T.Vector2(.23+.51*f,-.19-f*1.41)}),80)
  const throatMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{clock:{value:0},warm:{value:0},drive:{value:1}},
    vertexShader:'varying vec2 coord;varying vec3 n,eye;void main(){coord=uv;n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);eye=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader:`varying vec2 coord;varying vec3 n,eye;uniform float clock,warm,drive;
    void main(){float f=coord.y;float flow=.60+.25*sin(46.*coord.x+f*8.-clock*1.7)+.13*sin(94.*coord.x-f*11.+clock*1.3);
    float rim=.43+.57*(1.-abs(dot(normalize(n),normalize(eye))));
    vec3 c=mix(vec3(.69,.27,.06),mix(vec3(.32,.23,.80),vec3(.9,.31,.07),warm),f);
    gl_FragColor=vec4(c,drive*(.055+.115*f)*flow*rim);}`
  })
  const gas=new T.Mesh(throatGeometry,throatMaterial);gas.renderOrder=2;parent.add(gas)
  const inverse=new T.Matrix4(),direction=new T.Vector3()
  return (t:number,w:Weather,power:number,ex:number,camera:T.Camera)=>{
    mesh.visible=w!=='chilldown'&&ex<.12&&power>.015
    gas.visible=mesh.visible;throatMaterial.uniforms.clock.value=t;throatMaterial.uniforms.warm.value=w==='thermal'?1:0;throatMaterial.uniforms.drive.value=power
    if(!mesh.visible)return
    mesh.scale.y=(1.60+.49*power)*(1.+.011*Math.sin(t*11.3))
    mesh.updateWorldMatrix(true,false)
    inverse.copy(mesh.matrixWorld).invert()
    camera.getWorldDirection(direction)
    mat.uniforms.uRay.value.copy(direction.transformDirection(inverse))
    mat.uniforms.uTime.value=t;mat.uniforms.uHot.value=w==='thermal'?1:0
    mat.uniforms.uDrive.value=(.64+.36*power)*(1.-ex/.12)
  }
}

export function makeRoutes(routes:FlowRoute[]){
  const clock={value:0}, strength={value:.62},heat={value:0},mats=new Map<string,T.ShaderMaterial>()
  const colors=[new T.Color('#97dcff'),new T.Color('#71ebbc'),new T.Color('#ffa15e')]
  for(const route of routes){
    const key=route.kind+':'+route.reverse
    if(!mats.has(key))mats.set(key,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{clock,strength,heat,uFlowEnabled:{value:1},tint:{value:colors[route.kind]},dir:{value:route.reverse?-1:1}},
      vertexShader:'varying float u;void main(){u=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying float u;uniform float clock,strength,heat,dir,uFlowEnabled;uniform vec3 tint;
      void main(){float phase=fract(u*4.-clock*.65*dir);float dash=smoothstep(.56,.70,phase)*(1.-smoothstep(.91,.985,phase));
      vec3 c=mix(tint,vec3(1.,.49,.13),heat*.34);gl_FragColor=vec4(mix(vec3(.36,.42,.44),c*(.71+.55*dash),uFlowEnabled),strength*mix(.12,.36+.60*dash,uFlowEnabled));
      #include <colorspace_fragment>
      }`
    }))
    const mesh=new T.Mesh(new T.TubeGeometry(route.curve,55,.014,7,false),mats.get(key))
    mesh.renderOrder=2;route.parent.add(mesh)
  }
  return (t:number,w:Weather)=>{clock.value=t;strength.value=w==='chilldown'?.98:.69;heat.value=w==='thermal'?1:0;for(const [key,mat] of mats){mat.depthTest=w!=='thermal';mat.uniforms.uFlowEnabled.value=w==='chilldown'&&key.startsWith('2:')?0:1}}
}

export function makeVents(parent:T.Group){
  const n=46,rng=random(7869),geo=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(1,1)
  geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);geo.setAttribute('uv',quad.attributes.uv)
  const inst:number[]=[]
  for(let i=0;i<n;i++)inst.push(i<29?-1:1,rng(),rng(),rng())
  geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(inst),4));geo.instanceCount=n
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0},cold:{value:0},gain:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 seed;varying vec2 p;varying float f,k;uniform float clock,cold;
    void main(){
      float side=seed.x;f=fract(clock*(.22+.10*seed.z)+seed.y);k=seed.w;
      vec3 vent=vec3(side*1.65,2.07,-.34);
      vent.x+=side*f*(.34+.49*cold)+(.05+.10*f)*sin(f*7.+seed.w*11.);
      vent.y+=f*(.25+.44*seed.z)-cold*f*f*1.33+.06*sin(f*9.+seed.y*15.);
      vent.z+=f*(.24+.30*seed.z);
      vec4 mv=modelViewMatrix*vec4(vent,1.);float size=(.11+.72*f)*(.64+.46*cold);
      mv.xy+=position.xy*vec2(1.6,1.)*size;
      p=uv*2.-1.;gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec2 p;varying float f,k;uniform float cold,gain;
    float hash2(vec2 q){return fract(sin(dot(q,vec2(36.23,13.49)))*43758.5453);}
    float vapor(vec2 q){
      vec2 h=floor(q),a=fract(q);a=a*a*(3.-2.*a);
      return mix(mix(hash2(h),hash2(h+vec2(1.,0.)),a.x),mix(hash2(h+vec2(0.,1.)),hash2(h+vec2(1.)),a.x),a.y);
    }
    void main(){float twist=.10*sin(p.y*9.+k*17.)+.06*cos(p.x*7.+f*13.);
    float r=dot(p+twist,p+twist),w=exp(-3.5*r)*(1.-smoothstep(.48,1.,r));
    float mist=.59+.66*vapor(p*3.4+vec2(f*1.5,k*32.))+.19*vapor(p*8.6-k*9.);
    float a=sin(3.14159265*f)*w*mist*(.080+.113*cold)*gain;
    gl_FragColor=vec4(mix(vec3(.68,.77,.82),vec3(.80,.88,.90),cold),a);}`
  })
  const fog=new T.Mesh(geo,mat);fog.frustumCulled=false;fog.renderOrder=4;parent.add(fog)
  return (t:number,w:Weather,ex:number)=>{mat.uniforms.clock.value=t;mat.uniforms.cold.value=w==='chilldown'?1:0;mat.uniforms.gain.value=w==='thermal'?.19:1;fog.visible=ex<.3}
}

export function makeSparks(parent:T.Group){
  const rng=random(618),n=24,geo=new T.BufferGeometry(),seeds:number[]=[]
  for(let i=0;i<n;i++)seeds.push(rng(),rng(),rng())
  geo.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},
    vertexShader:`uniform float clock;varying float alpha;
    void main(){float f=fract(clock*(.39+position.z*.68)+position.x),a=position.y*6.2832;
    float r=(.65+.32*position.x)*(1.-.55*f)+.12*f*f;vec3 p=vec3(r*cos(a),-1.61-2.0*f,r*sin(a));
    alpha=.42*sin(f*3.14159)*step(.29,position.z);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.+1.2*position.z;}`,
    fragmentShader:'varying float alpha;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.68,.61,.97,alpha*(1.-smoothstep(.1,1.,r)));}'})
  const mesh=new T.Points(geo,mat);mesh.frustumCulled=false;parent.add(mesh)
  return (t:number,w:Weather,ex:number)=>{mesh.visible=w!=='chilldown'&&ex<.08;mat.uniforms.clock.value=t}
}
export function makeGuides(scene:T.Scene){
  const guides=new T.Group();scene.add(guides)
  const add=(p:P[],color:number,dash=.060,gap=.048,opacity=.53)=>{
    const g=new T.BufferGeometry().setFromPoints(p.map(v))
    const l=new T.Line(g,new T.LineDashedMaterial({color,dashSize:dash,gapSize:gap,transparent:true,opacity,depthWrite:false}))
    l.computeLineDistances();guides.add(l)
  }
  add([[0,-3.13,0],[0,3.66,0]],0xe2ab71,.105,.067)
  add([[-2.58,1.34,0],[2.59,1.34,0]],0x8cbac1,.09,.047)
  for(const s of [-1,1])add([[s*.70,2.06,-.1],[s*1.20,2.40,-.12]],0x87bec5)
  for(const [y,r] of [[.82,.77],[-1.96,.65],[-2.70,1.23]]){
    const circle:P[]=[];for(let i=0;i<=100;i++)circle.push([r*Math.sin(i*TAU/100),y,r*Math.cos(i*TAU/100)])
    add(circle,0xabbdb7,.045,.075,.38)
  }
  return guides
}
