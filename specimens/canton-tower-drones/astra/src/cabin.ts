import * as T from 'three'
const V=T.Vector3
export function createCabin(scene:T.Scene){
 const group=new T.Group()
 group.name='Bubble Tram • Cabin 01'
 scene.add(group)
 // Brushed bronze with a cool edge from the glass and a warm reflection from the floor lamps.
 const metal=(color:number,shine:number)=>new T.ShaderMaterial({
  uniforms:{base:{value:new T.Color(color)},polish:{value:shine}},
  vertexShader:`varying vec3 n;varying vec3 p;
    void main(){n=normalMatrix*normal;p=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec3 n;varying vec3 p;uniform vec3 base;uniform float polish;
    void main(){
     vec3 N=normalize(n+1e-6),r=reflect(normalize(p+1e-6),N);
     float band=.4+.34*r.y+.26*sin(13.*r.y+.35*sin(7.*r.x));
     vec3 gold=vec3(1.,.54,.23);
     vec3 c=base*(.14+1.4*band);
     c+=polish*(vec3(.21,.38,.68)*exp(-24.*abs(r.y-.28))+.54*gold*exp(-48.*abs(r.y+.38)));
     c+=polish*gold*.34*exp(-65.*abs(abs(r.x)-.83));
     c+=vec3(.47,.12,.16)*polish*.21*exp(-6.*abs(r.y+.4));
     gl_FragColor=vec4(c,1.);
    }`
 })
 const bronze=metal(0x55331f,.72),rubber=metal(0x141221,.13),chrome=metal(0x986c40,1.4)
 const leather=metal(0x5f2c26,.08)
 const ribbon=new T.MeshBasicMaterial({color:new T.Color(1.5,.59,.14)})
 function tube(fn:(t:number)=>T.Vector3,r:number,mat:T.Material,parts=50){
  const path=Array.from({length:parts+1},(_,i)=>fn(i/parts))
  const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),parts,r,12),mat)
  group.add(mesh)
 }
 function arc(h:number,r:number,th:number,mat:T.Material,az=1.8,from=-az){
  tube(t=>{const a=from+(az-from)*t;return new V(r*Math.sin(a),h,-r*Math.cos(a))},th,mat,70)
 }
 for(const k of [-1,1]){
  const rib=(da:number,r=1.67)=>(t:number)=>{
   const a=k*(.667+da-.068*Math.sin(t*Math.PI*2-.3))
   const p=(t-.5)*1.65
   return new V(r*Math.sin(a)*Math.cos(p),r*Math.sin(p),-r*Math.cos(a)*Math.cos(p))
  }
  tube(rib(0),.055,rubber);tube(rib(.004,1.632),.044,bronze)
  tube(rib(-.022,1.608),.006,chrome);tube(rib(.022,1.61),.006,chrome)
  tube(rib(.004,1.59),.0032,ribbon)
  for(let j=0;j<8;j++){
   const screw=new T.Mesh(new T.SphereGeometry(.009,10,8),chrome)
   screw.position.copy(rib(.014,1.595)(.18+j*.09));group.add(screw)
  }
 }
 arc(.765,1.47,.075,rubber);arc(.729,1.452,.043,bronze);arc(.719,1.408,.006,ribbon)
 arc(-.826,1.49,.115,rubber)
 arc(-.778,1.381,.048,bronze);arc(-.76,1.35,.009,ribbon)
 arc(-.532,1.386,.024,chrome);arc(-.565,1.39,.005,bronze)
 for(const a of [-1.15,-.65,-.255,.255,.65,1.15]){
  tube(t=>new V(1.39*Math.sin(a),-.86+t*.33,-1.39*Math.cos(a)),.016,bronze,4)
 }
 for(const k of [-1,1]){
  const end=new T.Mesh(new T.SphereGeometry(.119,24,16),leather)
  end.position.set(1.21*Math.sin(.493)*k,-.547,-1.21*Math.cos(.493))
  group.add(end)
  arc(-.547,1.21,.119,leather,1.68*k,.493*k)
  arc(-.446,1.205,.025,bronze,1.68*k,.483*k)
  arc(-.497,1.103,.009,chrome,1.68*k,.485*k)
  arc(-.74,1.058,.134,leather,1.68*k,.469*k)
  for(let i=0;i<10;i++){
   const a=k*(.498+.063*i)
   tube(t=>{const p=.3+t*2.78,r=1.21-.119*Math.sin(p);return new V(r*Math.sin(a),-.547+.119*Math.cos(p),-r*Math.cos(a))},.0028,rubber,12)
  }
 }
 const kick=new T.Mesh(new T.CylinderGeometry(1.49,1.41,.65,96,1,true),rubber)
 kick.material.side=T.DoubleSide
 kick.position.y=-1.2;group.add(kick)
 return group
}
export function createLights(scene:T.Scene){
 const beams:T.Mesh[]=[]
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{gain:{value:0}},
  vertexShader:`varying vec2 v;varying vec3 N;varying vec3 dw;void main(){v=uv;N=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(position,1.);dw=mv.xyz;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float gain;varying vec2 v;varying vec3 dw;varying vec3 N;
   void main(){float l=(1.-v.y)*abs(dot(normalize(dw+1e-6),normalize(N+1e-6)));gl_FragColor=vec4(vec3(.43,.69,1.)*l*l*.38*gain,1.);}`
 })
 const geo=new T.CylinderGeometry(36,.65,1,20,1,true).translate(0,.5,0)
 for(let i=0;i<8;i++){
  const beam=new T.Mesh(geo,mat)
  beam.position.set(-380+i*98,8,-640)
  beams.push(beam);scene.add(beam)
 }
 const up=new V(0,1,0),d=new V()
 return (time:number,phase:number,center:T.Vector3)=>{
  mat.uniforms.gain.value=T.MathUtils.smoothstep(phase,0,.043)*(1-T.MathUtils.smoothstep(phase,.128,.227))
  beams.forEach((b,i)=>{
   b.visible=mat.uniforms.gain.value>0
   d.copy(center).sub(b.position)
   d.x+=Math.sin(time*.78+i*1.2)*160;d.z+=Math.cos(time*.53+i)*140
   b.scale.y=d.length()*1.33;b.quaternion.setFromUnitVectors(up,d.normalize())
  })
 }
}
