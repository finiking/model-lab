import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {randomSource,canvasMap,V,TAU,Glare, Batch,nightFog} from './ice'

export function makeRiver(scene:T.Scene){
 const rand=randomSource(292)
 const frost=canvasMap(1024,c=>{
   const px=c.createImageData(1024,1024)
   for(let i=0;i<px.data.length;i+=4){
    px.data[i]=0;px.data[i+1]=rand()*255;px.data[i+2]=rand()*255;px.data[i+3]=255
   }
   c.putImageData(px,0,0)
   for(let i=0;i<2200;i++){
    let a=rand()*TAU
    c.beginPath();c.arc(rand()*1024,rand()*1024,rand()*390+45,a,a+rand()*.75+.12)
    c.lineWidth=rand()*.97+.23
    c.strokeStyle='rgba(244,251,255,'+(.04+rand()*.39)+')'
    c.stroke()
   }
   for(let i=0;i<22;i++){
    let x=rand()*1024,y=rand()*1024,a=rand()*TAU
    c.beginPath();c.moveTo(x,y)
    for(let j=0;j<24;j++){x+=Math.cos(a)*12+rand()*15-7;y+=Math.sin(a)*12+rand()*13-6;c.lineTo(x,y)}
    c.lineWidth=.95;c.strokeStyle='rgba(210,244,255,.34)';c.stroke()
   }
 })
 const ground=new Reflector(new T.PlaneGeometry(4800,4800),{
  textureWidth:1120,textureHeight:630,multisample:0,
  shader:{uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},mist:{value:new T.Color()},grit:{value:frost},mood:{value:0}},
   vertexShader:`
    uniform mat4 textureMatrix;varying vec4 plane;varying vec3 wp;
    void main(){
     plane=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
   fragmentShader:`
    uniform vec3 mist;uniform float mood;uniform sampler2D tDiffuse,grit;
    varying vec4 plane;varying vec3 wp;
    float noise(vec2 p){
     vec2 cell=floor(p),u=fract(p);u=u*u*(3.-2.*u);
     vec2 coord=(cell+.5+u)*.0009765625;
     return texture2D(grit,coord).b;
    }
    void main(){
     vec2 p=wp.xz;
     float d=max(.001,length(wp-cameraPosition));
     vec3 eye=(cameraPosition-wp)/d;
     vec3 scratches=texture2D(grit,p*.042).rgb;
     float dunes=.54*noise(p*.083)+.26*noise(p*.265)+.13*noise(p*1.5)+.07*scratches.g;
     float snow=smoothstep(.92,1.21,length((p-vec2(0.,30.))*vec2(.039,.021))+(dunes-.5)*.48);
     float river=abs(p.y+225.+sin(p.x*.023)*53.);
     snow*=.38+.62*smoothstep(15.,52.,river);
     snow*=.52+.48*smoothstep(.08,.68,dunes);
     vec2 uv=plane.xy/max(.0001,plane.w);
     vec2 rough=vec2(noise(p*vec2(1.4,5.2)),noise(p*vec2(1.2,7.8)))-.5;
     uv+=(rough+(scratches.gb-.5)*.28)*vec2(.0018,.006)*(.31+snow*1.88+dunes);
     vec2 e=vec2(.00048,.00143)*(.45+snow*2.+dunes);
     vec3 reflection=texture2D(tDiffuse,uv).rgb*.48;
     reflection+=(texture2D(tDiffuse,uv+e).rgb+texture2D(tDiffuse,uv-e).rgb)*.18;
     reflection+=(texture2D(tDiffuse,uv+e*2.6).rgb+texture2D(tDiffuse,uv-e*2.6).rgb)*.08;
     float fr=pow(max(1.-abs(eye.y),.00001),3.);
     float dawn=step(1.5,mood);
     vec3 tint=mood<.5?vec3(.083,.157,.275):vec3(.21,.115,.16);
     tint=mix(tint,vec3(.59,.69,.89),dawn);
     vec3 color=tint*(.11+.17*dunes+.17*dawn)+min(reflection,vec3(4.))*(.36+.49*fr)*vec3(.8,.9,1.);
     color+=vec3(.53,.75,1.)*(scratches.r*.27+smoothstep(.67,.89,dunes)*.09+.009*scratches.g);
     vec3 ground=tint*(.57+dunes*.88+scratches.g*.12)+reflection*.082;
     ground*=.73+.27*smoothstep(5.,23.,length(vec2(p.x,p.y*.56)));
     color=mix(color,ground,snow);
     gl_FragColor=vec4(mix(color,mist,1.-exp(-.00000625*d*d)),1.);
    }`
  }})
 ground.rotation.x=-Math.PI/2
 const uniforms=(ground.material as T.ShaderMaterial).uniforms
 scene.add(ground)
 // Draw the reflection first. Switching framebuffers in the middle of an
 // MSAA render may invalidate the color tiles that still need resolving.
 const reflect = ground.onBeforeRender.bind(ground)
 ground.onBeforeRender=()=>{}
 const mirrorGroup=new T.Group()
 const renderMirror=(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera)=>{
   camera.updateMatrixWorld()
   ground.updateMatrixWorld()
   reflect(renderer,scene,camera,ground.geometry,ground.material as T.Material,mirrorGroup)
 }
 return (mood:number,renderer:T.WebGLRenderer,camera:T.PerspectiveCamera)=>{uniforms.mist.value.setHex(nightFog[mood]);uniforms.mood.value=mood;renderMirror(renderer,camera)}
}

export function makeSnow(scene:T.Scene){
 const count=18900,seed=randomSource(881),xyz=new Float32Array(count*3)
 for(let i=0;i<xyz.length;i++)xyz[i]=seed()
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(xyz,3))
 const mat=new T.ShaderMaterial({uniforms:{clockS:{value:0},dawn:{value:0},act:{value:0}},
 vertexShader:`
  uniform float clockS,dawn,act;varying float alpha;
  void main(){
   float phase=position.z*98.2;
   float speed=.48+position.x*1.12;
   float closeUp=step(.63,position.x);
   vec3 span=mix(vec3(120.,84.,120.),vec3(38.,31.,38.),closeUp);
   vec3 origin=vec3(fract(position.x*3.73),position.yz)*span;
   origin.x+=clockS*(.58+2.78*dawn)+sin(phase+clockS*.88)*.45;
   origin.z+=.36*cos(clockS+phase)+clockS*.23;
   origin.y-=clockS*speed*(1.+dawn*.77);
   vec3 offset=mod(origin-cameraPosition+span*.5,span)-span*.5;
   vec3 pos=cameraPosition+offset;
   vec4 p=viewMatrix*vec4(pos,1.);
   gl_Position=projectionMatrix*p;
   float radius=position.y*position.y*.093+.014;
   gl_PointSize=clamp(radius*1230./max(.2,-p.z),1.7,14.+7.*dawn);
   alpha=smoothstep(.5,4.,-p.z)*(1.-smoothstep(37.,60.,length(offset)))*step(.04,pos.y);
   alpha*=1.-smoothstep(11.,19.,length(offset))*closeUp;
   alpha*=.38+.37*position.x+.24*sin(phase+clockS*3.);
   alpha*=1.-.68*closeUp;
   alpha*=1.+.72*smoothstep(.17,.32,act)*(1.-smoothstep(.55,.85,act))+1.68*dawn;
  }`,
 fragmentShader:`
 varying float alpha;uniform float dawn;
 void main(){
  vec2 p=gl_PointCoord-.5;
  p.y=(p.y+p.x*dawn*.65)*(1.+1.85*dawn);
  float a=1.-smoothstep(.06,.51,length(p));
  gl_FragColor=vec4(vec3(.93,1.12,1.42),clamp(a*alpha,0.,.97));
 }`,transparent:true,depthWrite:false})
 const flakes=new T.Points(g,mat)
 flakes.frustumCulled=false;flakes.renderOrder=19
 scene.add(flakes)
 return(time:number,mood:number,hero:number)=>{
   mat.uniforms.clockS.value=time;mat.uniforms.dawn.value=+(mood===2);mat.uniforms.act.value=hero
 }
}

export function makeCrowd(scene:T.Scene,glow:Glare){
 const random=randomSource(11)
 // Small pools of lamp light and ground contact occlusion.
 const pools=new Batch(), lamps=new Batch(), visitors=new Batch()
 const palette=[0x182140,0x314462,0xb02326,0xe88c32,0x593880,0x407aa1,0xe4cbae,0xbb3970,0x110f20,0x382123,0xfcc985,0x33798f,0xfafaff,0xff9d26,0x94eaff,0x33a4ff]
 const pace={value:0}
 const skateShader=`
  uniform float seconds;
  attribute vec4 spin;
  vec3 skate(vec3 p){
    if(spin.w<.001)return p;
    float t=seconds*spin.w+spin.z;
    float dz=sin(t)-sin(spin.z), dx=cos(t)-cos(spin.z);
    float a=t-spin.z,c=cos(a),s=sin(a);
    vec2 turn=mat2(c,s,-s,c)*(p.xz-spin.xy);
    return vec3(turn.x+spin.x+3.2*dx,p.y,turn.y+spin.y+4.9*dz);
  }
 `
 const mat=new T.ShaderMaterial({uniforms:{seconds:pace,paint:{value:palette.map(c=>new T.Color(c))},day:{value:0}},
 vertexShader:`
 ${skateShader}
 attribute vec3 style;varying vec3 tint;
 uniform vec3 paint[16];uniform float day;
 void main(){
   vec3 n=normal;
   vec3 base=paint[int(style.x+.5)];
   float light=max(0.,dot(n,vec3(-.6,.67,.27)));
   float back=max(0.,dot(n,vec3(.1,.6,-.83)));
   tint=base*((.32+.66*light)*(.78+.41*day)+back*.41)+vec3(.05,.16,.26)*back;
   if(style.x>12.5)tint=base*style.z*2.5;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(skate(position),1.);
 }`,fragmentShader:`varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}`})
 const patch=new T.PlaneGeometry(1,1)
 function pool(x:number,z:number,size:number,k:number){
  pools.add(patch,V(x,.021,z),k,V(size,size*(k===0?.56:1),1),new T.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2))
 }
 for(let side of [-1,1]){
  for(let i=0;i<13;i++){
   let z=14+i*4.1,x=side*(12+Math.sin(.31*i)*4.3+i*.69)
   if(side===1 && z>34)continue
   let tall=i%3===0,h=tall?3.33:1.16
   pool(x,z,tall?8:4,1)
   lamps.cyl(x,.21,z,.47,.32,.42,1)
   lamps.cyl(x,h*.47,z,tall?.145:.22,.13,h*.91,9,6)
   lamps.cyl(x,h-.39,z,.29,.37,.18,3,6)
   lamps.cyl(x,h,z,.24,.287,.61,13,6)
   lamps.cyl(x,h+.39,z,.43,.07,.26,2,6)
   lamps.cyl(x,h+.58,z,.082,.022,.21,13,5)
   glow.add(V(x,h,z+.29),tall?6:3.5,0xff961f,1.74)
  }
 }
 for(let [x,z] of [[-25,48],[-31,40],[-35,30],[-42,24],[30,23],[37,16]]){
  pool(x,z+2.3,11,1)
 }
 const motion:number[]=[], shadows:number[]=new Array(pools.points.length/3*4).fill(0)
 const sphere=new T.SphereGeometry(1,8,6)
 function round(x:number,y:number,z:number,w:number,h:number,d:number,material:number){
   visitors.add(sphere,V(x,y,z),material,V(w,h,d))
 }
 // Pools of colored light under the lantern sculptures and the launch ramp.
 for(let [x,z,width] of [[-102,-62,28],[-110,-18,23],[-28,-98,19],[8,-107,19],[39,-112,32],[84,-111,21],[104,-26,28],[71,2,21],[94,49,30],[12,-67,16],[-39,-27,19],[-136,-39,51],[125,-181,80]]){
   pool(x,z,width,2)
   for(let i=0;i<4;i++)shadows.push(0,0,0,0)
 }
 const rand=randomSource(373)
 for(let i=0;i<102;i++){
   const ice=i<14
   const angle=random()*TAU
   let z=ice?26+Math.floor(i/2)*4.7+4.9*Math.sin(angle):11+random()*44
   let x=ice?(i%2?-1:1)*(4.2+random()*4.1)+3.2*Math.cos(angle):(random()-.5)*(z>34?37:55)
   if(!ice && Math.abs(x)<11)x+=Math.sign(x)*9
   if(!ice && x< -6&&z>44&&z<55&&x>-16)continue
   if(Math.abs(x)<6&&z<23)continue
   if(ice&&z>48.5) z-=6
   if(Math.abs(x+19.6)<4.4&&Math.abs(z-40)<2)continue
   if(x>16&&z>31)continue
   const size=(.75+random()*.35)
   const coat=1+Math.floor(random()*7),hat=random()>.5?12:2
   const a=ice?-angle:TAU*random()
   const hip=.68*size, shoulder=1.21*size
   const spin=[x,z,angle,ice?.33+.13*random():0]
   pool(x,z,2.66*size,0)
   for(let j=0;j<4;j++)shadows.push(...spin)
   const before=visitors.points.length
   visitors.at(V(x,0,z),a,()=>{
    const lean=ice?.12:.028,variation=rand()
    const tall=variation<.3
    // Rounded insulated jackets, fur collars, a turned cuff and bobble.
    visitors.cyl(0,(hip+shoulder)*.5,lean*.55,.25*size,.212*size,(shoulder-hip)*(tall?1.45:1.13),coat,10)
    round(0,shoulder-.071,lean*.64,.243*size,.11,.198*size,coat)
    round(0,hip-.023,lean*.45,.245*size,.125,.23*size,coat)
    if(tall)visitors.cyl(0,hip-.145,lean*.41,.291*size,.23*size,.19,coat,10)
    round(0,shoulder+.16*size,lean,.149*size,.175*size,.142*size,10)
    round(0,shoulder+.18*size,lean-.052,.163*size,.174*size,.13*size,9)
    for(let s of [-1,1])round(s*.064*size,shoulder+.163*size,lean+.125*size,.016,.019,.015,8)
    round(0,shoulder+.023,lean,.222*size,.087,.204*size,hat)
    visitors.block(.08,shoulder-.102,lean-.185,.082,.24,.033,hat)
    round(0,shoulder+.292*size,lean,.164*size,.138*size,.166*size,coat)
    visitors.cyl(0,shoulder+.26*size,lean,.176*size,.173*size,.075,hat,10)
    round(0,shoulder+.429*size,lean,.059,.059,.059,12)
    for(let s of [-1,1]){
     let back=s===1&&ice
     let dz=s*(ice?.34:.07+variation*.115),foot=V(s*(ice?.21:.119),back?.151:.08,dz)
     const knee=V(foot.x*.79,hip*.49,dz*.58+(ice?.146:.038))
     visitors.line(V(s*.113,hip+.04,0),knee,.103,0,7)
     visitors.line(knee,foot,.09,0,7)
     round(knee.x,knee.y,knee.z,.089,.089,.09,0)
     round(foot.x,foot.y,dz+.053,.092,.082,.169,8)
     if(ice)visitors.block(foot.x,foot.y-.07,dz+.047,.03,.03,.32,12)
     let elbow=V(s*.291,shoulder-(ice?.18:.23),lean-dz*.44)
     const hand=V(s*(ice?.508:.305),shoulder-(ice?.15+variation*.2:.419),lean-dz*.83)
     visitors.line(V(s*.17,shoulder-.065,lean*.8),elbow,.093,coat,7)
     round(elbow.x,elbow.y,elbow.z,.094,.094,.094,coat)
     visitors.line(elbow,hand,.086,coat,7)
     round(hand.x,hand.y,hand.z,.074,.092,.072,8)
    }
   })
   for(let j=before;j<visitors.points.length;j+=3)motion.push(...spin)
 }
 const contact=pools.make(new T.ShaderMaterial({uniforms:{seconds:pace},transparent:true,depthWrite:false,
   vertexShader:`
    ${skateShader}
    varying float typeId;varying vec2 v;
    attribute vec3 style;
    void main(){typeId=style.x;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(skate(position),1.);}
   `,fragmentShader:`
    varying float typeId;varying vec2 v;
    void main(){
     float f=1.-smoothstep(.02,.5,length(v-.5));
     gl_FragColor=typeId>1.5?vec4(.024,.25,1.75,.56*f*f):typeId<.5?vec4(.002,.009,.032,.58*f*f):vec4(1.7,.59,.08,.33*f*f);
    }`}))
 // The planes in this batch have identical winding and UVs.
 const coords=[]
 for(let i=0;i<pools.points.length/12;i++)coords.push(0,1,1,1,0,0,1,0)
 contact.geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
 const crowd=visitors.make(mat)
 const lanterns=lamps.make(mat)
 lanterns.geometry.setAttribute('spin',new T.Float32BufferAttribute(new Float32Array(lamps.points.length/3*4),4))
 contact.geometry.setAttribute('spin',new T.Float32BufferAttribute(shadows,4))
 crowd.geometry.setAttribute('spin',new T.Float32BufferAttribute(motion,4))
 scene.add(lanterns,crowd,contact)
 return (time:number,mood:number)=>{pace.value=time;mat.uniforms.day.value=+(mood===2)}
}
