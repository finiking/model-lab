import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export type P=[number,number,number]
export type Profile=[number,number][] // height, radius
export type Material=T.Material
export const TAU=Math.PI*2, startCut=.43, solidArc=Math.PI*1.5
export const v=(p:P)=>new T.Vector3(...p)
export const radial=(r:number,a:number,y:number):P=>[r*Math.sin(a),y,r*Math.cos(a)]
const up=new T.Vector3(0,1,0), identity=new T.Quaternion()
const batches=new Map<T.Group,Map<Material,T.BufferGeometry[]>>()
export let assemblyCount=0
export function group(parent:T.Object3D,name:string,at:P=[0,0,0]){
  const g=new T.Group();g.name=name;g.position.set(...at);parent.add(g);assemblyCount++;return g
}
export function place(parent:T.Group,geo:T.BufferGeometry,mat:Material,at:P=[0,0,0],rot:T.Quaternion=identity) {
  if(!batches.has(parent)) batches.set(parent,new Map())
  const set=batches.get(parent)!
  if(!set.has(mat))set.set(mat,[])
  if(geo.index) {const indexed=geo;geo=geo.toNonIndexed();indexed.dispose()}
  geo.applyMatrix4(new T.Matrix4().compose(v(at),rot,new T.Vector3(1,1,1)))
  set.get(mat)!.push(geo)
}
export function flush(){
  for(const [parent,byMaterial] of batches)for(const [mat,geos] of byMaterial){
    const out=mergeGeometries(geos)
    if(!out)throw new Error('Geometry merge failed: '+parent.name)
    out.computeBoundingSphere()
    const m=new T.Mesh(out,mat);parent.add(m);geos.forEach(g=>g.dispose())
  }
  batches.clear()
}
export function box(g:T.Group,size:P,at:P,m:Material,round=0,rot?:T.Quaternion){
  const geo=round?new RoundedBoxGeometry(...size,1,Math.min(round,...size.map(s=>s*.45))):new T.BoxGeometry(...size)
  place(g,geo,m,at,rot)
}
export function cyl(g:T.Group,r:number,h:number,at:P,m:Material,n=48,top=r,rot?:T.Quaternion){
  place(g,new T.CylinderGeometry(top,r,h,n),m,at,rot)
}
export function rod(g:T.Group,a:P,b:P,r:number,m:Material,n=12,r2=r){
  const dir=v(b).sub(v(a)),q=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize())
  cyl(g,r,dir.length(),v(a).add(v(b)).multiplyScalar(.5).toArray(),m,n,r2,q)
}
export function beam(g:T.Group,a:P,b:P,w:number,d:number,m:Material){
  const dir=v(b).sub(v(a));box(g,[w,dir.length(),d],v(a).add(v(b)).multiplyScalar(.5).toArray(),m,.012,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
}
export function ball(g:T.Group,r:number,at:P,m:Material,n=24){
  place(g,new T.SphereGeometry(r,n,Math.max(8,Math.round(n/2))),m,at)
}
export function ring(g:T.Group,r:number,t:number,y:number,m:Material,a=0,arc=TAU,n=88,c:P=[0,0,0]){
  const geom=new T.TorusGeometry(r,t,8,n,arc)
  geom.rotateZ(a-Math.PI/2);geom.rotateX(-Math.PI/2)
  place(g,geom,m,[c[0],y+c[1],c[2]])
}
export function pipe(g:T.Group,ps:P[],r:number,m:Material,n=36,sides=12){
  const curve=new T.CatmullRomCurve3(ps.map(v),false,'centripetal')
  place(g,new T.TubeGeometry(curve,n,r,sides,false),m)
  return curve
}
export function lathe(g:T.Group,p:Profile,m:Material,a=0,arc=TAU,n=96) {
  place(g,new T.LatheGeometry(p.map(([y,r])=>new T.Vector2(r,y)),n,a,arc),m)
}
export function surface(g:T.Group,rows:P[][],m:Material) {
  const pos:number[]=[],uv:number[]=[],idx:number[]=[];const nx=rows[0].length,ny=rows.length
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    pos.push(...rows[j][i]);uv.push(i/Math.max(1,nx-1),j/Math.max(1,ny-1))
    if(i<nx-1&&j<ny-1){const n=j*nx+i;idx.push(n,n+1,n+nx,n+1,n+nx+1,n+nx)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();place(g,geo,m)
}
export function section(g:T.Group,profile:Profile,thickness:number,out:Material,inner:Material,edge:Material,a=startCut,arc=solidArc){
  lathe(g,profile,out,a,arc)
  const inn:Profile=profile.map(([y,r])=>[y,Math.max(.012,r-thickness)])
  lathe(g,inn.slice().reverse(),inner,a,arc)
  for(const j of [0,profile.length-1])lathe(g,[profile[j],inn[j]],edge,a,arc)
  for(const ang of [a,a+arc])surface(g,profile.map(([y,r])=>[radial(r,ang,y),radial(r-thickness,ang,y)]),edge)
}
export function flange(g:T.Group,r:number,y:number,m:Material,h=.06,inner=r*.82,a=0,arc=TAU) {
  lathe(g,[[y-h/2,inner],[y-h/2,r-.013],[y-h/2+.012,r],[y+h/2-.012,r],[y+h/2,r-.013],[y+h/2,inner],[y-h/2,inner]],m,a,arc,72)
  if(arc<TAU-.0001)for(const angle of [a,a+arc])surface(g,[
    [radial(inner,angle,y-h/2),radial(r-.008,angle,y-h/2)],
    [radial(inner,angle,y+h/2),radial(r-.008,angle,y+h/2)]
  ],m)
}
export function bolts(g:T.Group,r:number,y:number,n:number,rad:number,m:Material,a=0,arc=TAU){
  for(let i=0;i<n;i++){const ang=a+(i+.5)*arc/n; cyl(g,rad,rad*.85,radial(r,ang,y),m,6)}
}
export function onPath(g:T.Group,c:T.Curve<T.Vector3>,s:number,r:number,h:number,m:Material,n=24){
  const p=c.getPointAt(s),d=c.getTangentAt(s);cyl(g,r,h,p.toArray(),m,n,r,new T.Quaternion().setFromUnitVectors(up,d))
}
