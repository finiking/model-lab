import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const PI=Math.PI, TAU=PI*2, V=T.Vector3
export function rng(s:number){return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296}
export const scene=new T.Scene(), camera=new T.PerspectiveCamera(39,1,1,18000)
export const u={clockS:{value:0},cycle:{value:0},atmos:{value:0},flash:{value:0},px:{value:810}}
export const common=`uniform float clockS,cycle,atmos,flash,px;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 float a=.52,n=0.;
 for(int i=0;i<6;i++){n+=a*noise2(p);p=mat2(1.69,1.12,-1.12,1.69)*p+28.3;a*=.49;}
 return n;
}
vec3 haze(vec3 col,vec3 w){
 float d=length(w-cameraPosition);
 float q=1.-exp(-max(0.,d-620.)*.00031);
 vec3 h=atmos==1.?vec3(.18,.062,.074):vec3(.032,.044,.099);
 return mix(col,h,q*.85);
}`
export function texture(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void,linear=false){
 const can=document.createElement('canvas');can.width=w;can.height=h
 paint(can.getContext('2d')!)
 const tex=new T.CanvasTexture(can);tex.anisotropy=4
 if(!linear)tex.colorSpace=T.SRGBColorSpace
 return tex
}
export const glow=(color:number,i=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(i)})
export const metal=(color:number,roughness=.45,metalness=.35)=>new T.MeshStandardMaterial({color,roughness,metalness})
export const glass=metal(0x245264),bronze=metal(0xb68a56),steel=metal(0x40616e),onyx=metal(0x182432)
export const gold=glow(0xffb452,2.4),ivory=glow(0xffdc9e,4),jade=glow(0x5fe8eb,1.3),red=glow(0xff1823,5)
export function mesh(g:T.BufferGeometry,m:T.Material,parent:T.Object3D=scene){
 const a=new T.Mesh(g,m);parent.add(a);return a
}
const unit=new T.BoxGeometry()
const up=new V(0,1,0)
export class Batch{
 parts=new Map<T.Material,T.BufferGeometry[]>()
 add(g:T.BufferGeometry,m:T.Material){
  if(!this.parts.has(m))this.parts.set(m,[])
  this.parts.get(m)!.push(g.index?g.toNonIndexed():g);return g
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,r=0){
  this.add(unit.clone().scale(w,h,d).rotateY(r).translate(x,y,z),m)
 }
 line(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,n=6,r2=r){
  const v=b.clone().sub(a)
  this.add(new T.CylinderGeometry(r2,r,v.length(),n).applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize())).translate(...a.clone().lerp(b,.5).toArray()),m)
 }
 ring(x:number,y:number,z:number,r:number,t:number,m:T.Material){
  this.add(new T.TorusGeometry(r,t,8,80).rotateX(Math.PI/2).translate(x,y,z),m)
 }
 finish(parent:T.Object3D=scene){
  for(const [m,gs] of this.parts){const g=mergeGeometries(gs);mesh(g,m,parent)}
  this.parts.clear()
 }
}
export function instances(ms:T.Matrix4[],m:T.Material,g:T.BufferGeometry=unit,parent:T.Object3D=scene){
 const obj=new T.InstancedMesh(g,m,ms.length);ms.forEach((a,i)=>obj.setMatrixAt(i,a));parent.add(obj);return obj
}
export function boxMatrix(x:number,y:number,z:number,w:number,h:number,d:number,r=0){
 return new T.Matrix4().makeRotationY(r).scale(new V(w,h,d)).setPosition(x,y,z)
}
export function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,us=1,vs=1){
 const g=new T.BufferGeometry().setFromPoints([a,b,c,d])
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,us,0,us,vs,0,vs],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return g
}
export function block(b:Batch,x:number,z:number,y:number,h:number,w:number,w2:number,m:T.Material,d=w,d2=w2){
 const g=new T.BoxGeometry(1,h,1),p=g.attributes.position
 for(let i=0;i<p.count;i++){const top=p.getY(i)>0;p.setX(i,p.getX(i)*(top?w2:w));p.setZ(i,p.getZ(i)*(top?d2:d))}
 g.computeVertexNormals();b.add(g.translate(x,y+h/2,z),m)
}
export function points(vertices:number[],colors:number[],sizes:number[],parent:T.Object3D=scene,moving=false){
 const g=new T.BufferGeometry()
 for(const [name,data,n] of [['position',vertices,3],['tint',colors,3],['size',sizes,1]] as const)g.setAttribute(name,new T.Float32BufferAttribute(data,n))
 const p=new T.Points(g,new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:u,
 vertexShader:common+`
 attribute vec3 tint;attribute float size;varying vec3 c;
 void main(){
 vec3 pos=position;
 ${moving?'if(abs(size)>1.)pos.x=mod(pos.x+3000.+sign(size)*clockS*15.,6000.)-3000.;else pos.z=mod(pos.z+3000.+sign(size)*clockS*15.,6000.)-3000.;':''}
 vec4 v=modelViewMatrix*vec4(pos,1.);
 gl_Position=projectionMatrix*v;
 float s=${moving?'max(4.4,abs(size))':'abs(size)'}*px*projectionMatrix[1][1]*.5/max(1.,-v.z);
 gl_PointSize=clamp(s,1.3,90.);c=tint*min(1.,.15+s*.43);
 }`,
 fragmentShader:`varying vec3 c;
 void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q);gl_FragColor=vec4(c*(exp(-r*110.)+.13*exp(-r*18.)),1.);}`}))
 p.frustumCulled=false; parent.add(p);return p
}
