import * as T from 'three'
export const PI=Math.PI, TAU=2*PI
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function randomSource(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export const nightFog=[0x335792,0x594774,0xf2cddd]
const up=V(0,1,0)
export const polar=(r:number,a:number,y=0)=>V(r*Math.sin(a),y,r*Math.cos(a))
export function canvasMap(dim:number,paint:(ctx:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=dim
  paint(canvas.getContext('2d')!)
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=4
  return tex
}
function masonry(){
 const N=1024,rand=randomSource(485)
 const base=canvasMap(N,c=>{
   c.fillStyle='#38495c';c.fillRect(0,0,N,N)
   for(let i=0;i<8;i++)for(let j=-1;j<4;j++){
    const x=j*256+(i%2)*128,y=i*128
    c.save(); c.beginPath();c.roundRect(x+1,y+1,254,126,6);c.clip()
    let g=c.createLinearGradient(x,y,x,y+128)
    let t=rand()*32
    for(const [p,k] of [[0,225],[.055,117],[.18,88],[.67,148],[.94,115],[1,230]]){
      g.addColorStop(p,'rgb('+[k-t,k+5-t,k+13-t].join(',')+')')
    }
    c.fillStyle=g;c.fillRect(x,y,256,128)
    for(let b=0;b<16;b++){
     c.fillStyle='rgba(242,255,255,'+(.017+rand()*.065)+')'
     c.beginPath();let ox=x+rand()*276,oy=y+rand()*141
     c.moveTo(ox,oy);c.lineTo(ox+rand()*90-40,oy+rand()*126-66);c.lineTo(ox-50+rand()*108,oy+rand()*130-70);c.fill()
    }
    for(let b=0;b<12;b++){
     let px=x+rand()*310-40,py=y+rand()*140,dx=rand()*15-7,dy=rand()*30-14
     c.strokeStyle='rgba(250,255,255,'+(.22+rand()*.5)+')';c.lineWidth=.65+rand()*2.1;c.beginPath();c.moveTo(px,py)
     for(let n=0;n<9;n++){px+=dx+rand()*17-8;py+=dy+rand()*13-6;c.lineTo(px,py)
      if(rand()<.3){c.lineTo(px+rand()*45-25,py+rand()*35-16);c.moveTo(px,py)}
     }c.stroke()
    }
    for(let b=0;b<400;b++){
      let w=rand()*3.4
      c.fillStyle='rgba(244,255,255,'+rand()*.72+')';c.fillRect(x+rand()*256,y+rand()*128,w,w)
    }
    c.strokeStyle='rgba(245,254,255,.94)';c.lineWidth=3;c.strokeRect(x+3,y+3,250,122)
    c.restore()
   }
 })
 const data=(base.image as HTMLCanvasElement).getContext('2d')!.getImageData(0,0,N,N).data
 const map=(kind:number)=>canvasMap(N,c=>{
   const buf=c.createImageData(N,N)
   for(let y=0;y<N;y++)for(let x=0;x<N;x++){
     let k=(x+y*N)*4,v=data[k+2],a=(x+(y>>7)%2*128)%256,b=y%128
     const edge=Math.min(a,255-a,b,127-b)
     let slope=(10-Math.min(edge,10))*10
     const rx=127+rand()*10-5+(data[k+4 & (N*N*4-1)]-v)*.35,ry=127+rand()*10-5+(data[k+N*4 & (N*N*4-1)]-v)*.35
     let l=kind===1?Math.min(247,48+v*.38+(edge<4?63:0)+rand()*50):Math.min(255,50+v*.64+(edge<6?66:0))
     buf.data[k]=kind===0?rx+(a<10?-slope:a>245?slope:0):l
     buf.data[k+1]=kind===0?ry+(b<10?slope:b>117?-slope:0):l
     buf.data[k+2]=kind===0?246:l;buf.data[k+3]=255
   }
   c.putImageData(buf,0,0)
 })
 return {albedo:{value:base},bevel:{value:map(0)},rough:{value:map(1)},emission:{value:map(2)}}
}
// Material channels 0–5: sapphire, cyan, amber, amethyst, deep ice, ruby.
// Channels 6–11 repeat the palette for embedded light strips.
const colors=[
 [0x0865fa,0x13d4ff,0xff9826,0x7840ff,0x101f74,0xff2c62],
 [0xe6041a,0xff6b21,0xffad29,0xf61139,0x480429,0xff1646],
 [0x599ddd,0xb8f5ff,0xffc57f,0x91a0ed,0x497ea4,0xebbce2]
].map(a=>a.map(c=>new T.Color(c)))
export function iceMaterial(){
 const uniforms={...masonry(),tones:{value:colors[0]},dawn:{value:0},act:{value:0},clock:{value:0},mist:{value:new T.Color(nightFog[0])}}
 const mat=new T.ShaderMaterial({
 uniforms,side:T.DoubleSide,
 vertexShader:`
 attribute vec3 style;
 varying vec3 wp,wn,code;
 void main(){
  code=style;wp=position;wn=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
 }`,
 fragmentShader:`
 uniform sampler2D albedo,bevel,rough,emission;
 uniform vec3 tones[6],mist;
 uniform float dawn,act,clock;
 varying vec3 wp,wn,code;
 void main(){
  float dist=max(.001,length(cameraPosition-wp));
  vec3 eye=(cameraPosition-wp)/dist;
  vec3 n=normalize(wn+vec3(.00001))*(gl_FrontFacing?1.:-1.);
  vec3 col=tones[int(mod(floor(code.x+.5),6.))];
  float h=code.y;
  float wave=exp(-abs(wp.y+4.-52.*act/.18)*.66)*smoothstep(0.,.013,act);
  float phase=sin(wp.y*.34+wp.x*.062-clock*1.6+act*12.56637);
  float resonance=smoothstep(.13,.24,act)*(1.-smoothstep(.81,.96,act));
  if(code.x>5.5){
    col=col*mix(2.56,.82,dawn)*code.z*(1.+wave+phase*.12*resonance);
    col+=vec3(.039,.046,.053)*code.z;
  }else{
    vec3 an=abs(n);vec2 q=an.x>an.z?wp.zy:wp.xy;
    if(an.y>.75)q=wp.xz;
    vec2 uv=q*vec2(.189,.207)+vec2(.13,.002);
    float v=texture2D(albedo,uv).r;
    vec2 bump=texture2D(bevel,uv).rg-.5;
    float frost=texture2D(rough,uv).r;
    float leds=texture2D(emission,uv).r;
    vec3 tangent=an.y>.75?vec3(1.,0.,0.):normalize(cross(n,vec3(.00001,1.,0.))+vec3(1.e-4));
    vec3 bN=normalize(n+tangent*bump.x+.88*bump.y*cross(n,tangent));
    float fr=pow(max(1.-abs(dot(eye,bN)),1.e-5),3.);
    vec3 bend=refract(-eye,bN,.768);
    vec2 deepUV=uv+.06*vec2(dot(bend,tangent),bend.y)+bump*.023;
    float vein=texture2D(emission,deepUV).r;
    float lit=max(0.,dot(bN,normalize(vec3(-.7,.54,.4))));
    float streak=.5+.5*cos(q.x*.9+q.y*.35+v*1.4);
    float ripples=.5+.5*cos(wp.y*1.94+q.x*.34+3.4*v);
    float core=.142+.51*exp(-h*5.)+.25*exp(-(1.-h)*8.)+.12*streak+.2*ripples*ripples;
    float bottom=1.-smoothstep(.0,.13,h);
    float side=.47+.53*lit+.14*bN.z;
    vec3 reflected=reflect(-eye,bN);
    float glint=pow(max(.00001,dot(reflected,normalize(vec3(-.35,.34,.65)))),23.);
    vec3 lightColor=mix(col,tones[1],.12*(1.+phase)*resonance);
    vec3 inner=lightColor*core*(.32+2.55*v*v+leds*.21)*side*code.z;
    inner+=col*vec3(.64,.82,1.)*(leds*leds*.23+bottom*.19+wave*1.7);
    vec3 rime=vec3(.43,.75,1.);
    vec3 spec=(rime*.21+col*.57)*fr*(.25+v)+rime*(1.2*glint*(1.-frost)+.68*smoothstep(.62,.96,v));
    // Back-lit fracture planes seen through the surface of the outer blocks.
    float fine=smoothstep(.45,.86,vein);
    float streakLight=pow(max(.00001,.5+.5*cos(5.2*reflected.x+1.8*reflected.z+4.*reflected.y)),12.);
    spec+=rime*(.078*fine+.25*streakLight*(.17+.74*fr)*frost);
    inner+=col*(fine*.35+fr*.08);
    vec3 daylit=(col*.74+rime*.17)*(v*.73+.35)*(lit*.77+.46)+vec3(1.,.54,.37)*max(0.,-bN.x)*.24;
    float finale=smoothstep(.78,.88,act)*(1.-smoothstep(.94,1.,act));
    inner+=finale*vec3(.52,.24,.08)*(.19+fr+.4*leds);
    col=mix(inner,daylit*code.z*.86+inner*.32,dawn)+spec;
    col+=vec3(.6,.79,1.)*max(0.,bN.y-.55)*(.22+1.25*dawn);
  }
  gl_FragColor=vec4(mix(col,mist,1.-exp(-dist*dist*.00000625)),1.);
 }`
 })
 return {mat,update(time:number,mood:number,hero:number){
  uniforms.clock.value=time; uniforms.act.value=hero; uniforms.tones.value=colors[mood]
  uniforms.dawn.value=mood===2?1:0; uniforms.mist.value.setHex(nightFog[mood])
 }}
}

type Vec=T.Vector3
const cache=new Map<string,T.BufferGeometry>()
function cached(key:string,fn:()=>T.BufferGeometry){if(!cache.has(key))cache.set(key,fn());return cache.get(key)!}
const box=cached('box',()=>new T.BoxGeometry())
export class Batch{
 points:number[]=[]; normals:number[]=[]; styles:number[]=[]; indices:number[]=[]
 root=new T.Matrix4()
 at(p:Vec,a:number,draw:()=>void){
  const old=this.root
  this.root=old.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(p));draw();this.root=old
 }
 add(g:T.BufferGeometry,p:Vec,k:number,s:Vec=V(1,1,1),q:T.Quaternion=new T.Quaternion(),power=1){
   const m=new T.Matrix4().compose(p,q,s).premultiply(this.root)
   const nm=new T.Matrix3().getNormalMatrix(m),pos=g.attributes.position,norm=g.attributes.normal
   const start=this.points.length/3,v=V()
   if(!g.boundingBox)g.computeBoundingBox()
   const min=g.boundingBox!.min.y,ht=Math.max(.0001,g.boundingBox!.max.y-min)
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(m)
    this.points.push(v.x,v.y,v.z)
    v.fromBufferAttribute(norm,i).applyMatrix3(nm).normalize()
    this.normals.push(v.x,v.y,v.z); this.styles.push(k,(pos.getY(i)-min)/ht,power)
   }
   if(g.index){for(let i=0;i<g.index.count;i++)this.indices.push(start+g.index.getX(i))}
   else {for(let i=0;i<pos.count;i++)this.indices.push(start+i)}
 }
 block(x:number,y:number,z:number,w:number,h:number,d:number,k:number,a=0,power=1){
   this.add(box,V(x,y,z),k,V(w,h,d),new T.Quaternion().setFromAxisAngle(up,a),power)
 }
 cyl(x:number,y:number,z:number,r:number,rt:number,h:number,k:number,n=8,a=PI/n,power=1){
   const taper=Math.round(rt/Math.max(.0001,r)*1000)/1000
   const key=[taper,n].join(':')
   const g=cached(key,()=>new T.CylinderGeometry(taper,1,1,n).toNonIndexed())
   if(!g.userData.flat){g.computeVertexNormals();g.userData.flat=true}
   this.add(g,V(x,y,z),k,V(r,h,r),new T.Quaternion().setFromAxisAngle(up,a),power)
 }
 line(a:Vec,b:Vec,r:number,k:number,n=4,power=1){
   const l=b.distanceTo(a)
   if(l<.00001)return
   const geom=cached('l'+n,()=>new T.CylinderGeometry(1,1,1,n,1,true))
   this.add(geom,a.clone().lerp(b,.5),k,V(r,l,r),new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize()),power)
 }
 path(pts:Vec[],r:number,k:number,n=4,power=1){for(let i=1;i<pts.length;i++) this.line(pts[i-1],pts[i],r,k,n,power)}
 make(mat:T.Material){
  const g=new T.BufferGeometry()
  for(let [key,attr] of [['position',this.points],['normal',this.normals],['style',this.styles]] as const)g.setAttribute(key,new T.Float32BufferAttribute(attr,3))
  g.setIndex(this.indices)
  const mesh=new T.Mesh(g,mat)
  mesh.matrixAutoUpdate=false;return mesh
 }
}
export class Glare{
 xyz:number[]=[]; size:number[]=[]; tone:number[]=[]
 add(p:Vec,size:number,tone=0xffc97b,power=1){
  this.xyz.push(p.x,p.y,p.z);this.size.push(size)
  let c=new T.Color(tone).multiplyScalar(power);this.tone.push(c.r,c.g,c.b)
 }
 make(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));g.setAttribute('extent',new T.Float32BufferAttribute(this.size,1));g.setAttribute('tone',new T.Float32BufferAttribute(this.tone,3))
  return new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
   attribute float extent;attribute vec3 tone;varying vec3 tint;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    tint=tone;gl_Position=projectionMatrix*p;gl_PointSize=min(224.,extent*682.*projectionMatrix[1][1]/max(.3,-p.z));
   }`,fragmentShader:`
   varying vec3 tint;
   void main(){
    vec2 q=gl_PointCoord-.5;
    float d=length(q),rays=exp(-min(abs(q.x),abs(q.y))*190.)*.33;
    float intensity=(exp(-d*12.)*.67+rays*exp(-d*6.))*(1.-smoothstep(.35,.5,d));
    gl_FragColor=vec4(tint*intensity,1.);
   }`}))
 }
}
