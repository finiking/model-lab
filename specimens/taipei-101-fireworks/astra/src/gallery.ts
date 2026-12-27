import * as T from 'three'
import {scene,Batch,mesh,common,u,TAU,V,bronze,gold,ivory,onyx,steel,metal,glow,points} from './core'
export const altitude=395
export function gallery(){
 const group=new T.Group();group.position.y=altitude;scene.add(group)
 const fixed=new Batch(),moving=new Batch()
 const sphere=new T.Group();group.add(sphere)
 // Horizontal machining grain, reflected strip lights and gilded plate edges.
 const gilded=new T.ShaderMaterial({uniforms:u,
 vertexShader:`varying vec3 n,w;void main(){
 w=(modelMatrix*vec4(position,1.)).xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
 fragmentShader:common+`varying vec3 n,w;
 void main(){
 vec3 v=normalize(cameraPosition-w);
 vec3 N=normalize(n);vec3 R=reflect(-v,N);
 float a=atan(R.x,R.z);
 float s=R.y;
 float brush=hash(vec2(floor(w.y*1420.),floor(a*11.)));
 vec3 g=vec3(1.,.467,.074);
 float light=.145+.37*(N.y+.46)+.19*cos(a*3.);
 light+=.81*exp(-abs(s-.44)*6.)+.46*exp(-abs(s+.86)*14.);
 light*=.55+.32*smoothstep(-.55,.36,s);
 light+=.56*max(0.,sin(6.*a+1.))*(.4+N.y*.38);
 float strips=exp(-13.*abs(cos(5.*a+.6)))*smoothstep(-.86,.7,s);
 light+=1.04*strips;
 light+=1.8*exp(-abs(s+.34)*56.)+.75*exp(-abs(s+.44)*100.);
 float key=dot(N,normalize(vec3(-.48,.57,.68)));
 float rim=pow(max(1e-5,1.-dot(v,N)),2.6);
 float occlusion=.68+.32*smoothstep(-.88,-.44,N.y);
 vec3 c=g*max(.035,light)*(.66+.18*brush)*occlusion;
 c+=vec3(1.,.77,.32)*(2.6*exp((key-1.)*64.)+rim*.53+strips*.23);
 c+=vec3(1.,.22,.062)*flash*(rim*.58+max(0.,-R.z)*.14);
 gl_FragColor=vec4(c,1.);
 }`})
 const groove=glow(0x7a430d)
 const plates=41
 for(let i=0;i<plates;i++){
  let a=5.5/plates,y=a*i-2.75
  const r=(h:number)=>Math.sqrt(Math.max(0,2.75**2-h*h))
  moving.add(new T.CylinderGeometry(r(y+a),r(y),a-.007,112,1,true).translate(0,y+a*.5,0),gilded)
  if(i) moving.ring(0,y,0,r(y)-.004,.007,groove)
 }
 const pt=(a:number,r:number,y:number)=>new V(Math.sin(a)*r,y,Math.cos(a)*r)
 const chrome=metal(0xb5c5d2,.28,.46)
 for(let s of [-1,1]){
  moving.line(new V(0,s*2.64,0),new V(0,s*2.82,0),.81,bronze,64)
  moving.ring(0,s*2.82,0,.81,.037,gold)
 }
 // A local Y axis runs from each fixed pin toward its moving clevis.
 // Keep the housing rigid at the socket and slide the rod inside it.
 const links:((offset:T.Vector3)=>void)[]=[]
 const axis=new V(0,1,0)
 function link(pin:T.Vector3,ball:T.Vector3,rope:boolean){
  const joint=new T.Group(),body=new Batch(),clevis=new Batch(),slider=new T.Group()
  group.add(joint);joint.add(slider)
  const y=(h:number,z=0)=>new V(0,h,z)
  const dir=new V()
  if(rope){
   for(let n=-1;n<=1;n++)body.line(y(0,.063*n),y(1,.063*n),.029,chrome,8)
   clevis.line(y(0),y(-1.21),.126,steel,16)
   clevis.line(y(-1.21),y(-1.36),.14,bronze,16)
   clevis.line(y(0),y(-.284),.16,bronze,16)
  }else{
   body.line(y(0),y(2.78),.203,onyx,18)
   for(const h of [.5,.72,2.54,2.73])body.line(y(h),y(h+.108),.222,h===.72?gold:bronze,20)
   clevis.line(y(0),y(-2.5),.098,chrome,16)
   clevis.line(y(-.18),y(-.62),.18,steel,16)
   clevis.add(new T.SphereGeometry(.201,18,10),bronze)
  }
  const housing=new T.Group()
  joint.add(housing);body.finish(housing);clevis.finish(slider)
  links.push(offset=>{
   dir.copy(ball).add(offset).sub(pin)
   const length=dir.length()
   joint.position.copy(pin);joint.quaternion.setFromUnitVectors(axis,dir.normalize())
   slider.position.y=length
   if(rope)housing.scale.y=length
  })
 }
 for(let j=0;j<8;j++){
  const a=(j+.5)*TAU/8
  link(pt(a,5.85,10),pt(a,2.26,1.48),true)
  const socket=pt(a,5.44,-4.7)
  link(socket,pt(a,1.45,-2.25),false)
  fixed.line(socket,pt(a,5.45,-5.16),.34,bronze,12)
 }
 for(let i=0;i<40;i++){
  const a=i*TAU/40
  const p=pt(a,15.2,-6),q=pt(a,15.2,8)
  fixed.line(p,q,i%5?.067:.175,steel,8)
  if(i%5===0)fixed.line(pt(a,14.97,-6),pt(a,14.97,8),.032,gold)
  if(i%5===0)fixed.line(pt(a,14.85,6.2),pt(a+TAU/8,14.85,-5.1),.08,steel,8)
  fixed.line(pt(a,6.26,-5.5),pt(a,6.26,-3.34),.043,chrome,10)
  fixed.line(pt(a,6.32,-5.5),pt(a,6.32,-3.42),.024,gold,8)
  fixed.line(pt(a,5.6,5),pt(a,14,5.8),.115,bronze,6)
 }
 for(let y of [-5,-2.4,4.4,5.2,7])fixed.ring(0,y,0,15.2,.08,steel)
 for(let r of [5.4,5.65,6.2,8.6,11.5,14.4]){
  fixed.ring(0,4.9,0,r,.22,onyx)
  fixed.ring(0,4.68,0,r,.029,gold)
  fixed.ring(0,-5.1,0,r,.21,steel)
  fixed.ring(0,-4.9,0,r,.052,gold)
 }
 for(let y of [-3.35,-3.49,-4.12])fixed.ring(0,y,0,6.26,.049,y===-3.49?ivory:chrome)
 fixed.add(new T.CircleGeometry(6.32,80).rotateX(-Math.PI/2).translate(0,-5.42,0),onyx)
 fixed.add(new T.RingGeometry(6.32,16,80).rotateX(-Math.PI/2).translate(0,-4.95,0),onyx)
 fixed.add(new T.CylinderGeometry(6.24,6.24,2,80,1,true).translate(0,-6,0),steel)
 const glass=new T.MeshBasicMaterial({transparent:true,opacity:.024,color:0x6cbaff,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending})
 fixed.add(new T.CylinderGeometry(15.18,15.18,13,80,1,true),glass)
 moving.finish(sphere);fixed.finish(group)
 const values:number[]=[],sizes:number[]=[],colors:number[]=[]
 for(let j=0;j<28;j++){values.push(...pt(j*TAU/28,6.21,-4.71).toArray());sizes.push(.74);colors.push(1.5,.57,.09)}
 points(values,colors,sizes,group)
 for(let i of [-1,1]){
  const l=new T.PointLight(i>0?0xffcb84:0xbadcff,34,23);l.position.set(i*4,2,2);group.add(l)
 }
 return (time:number,preset:number)=>{
  group.visible=preset===3
  if(!group.visible)return
  sphere.position.set(.068*Math.sin(time*.82),0,.053*Math.cos(time*.93))
  links.forEach(update=>update(sphere.position))
 }
}
