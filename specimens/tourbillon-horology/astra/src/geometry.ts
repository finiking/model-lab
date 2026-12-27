import * as T from 'three'
export const TAU = Math.PI * 2
export type Material = T.Material | T.Material[]
export function mesh(parent:T.Object3D, geometry:T.BufferGeometry, mat:Material,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,mat); m.position.set(x,y,z); parent.add(m); return m
}
export function outline(coords:number[][], smooth=false) {
  const s=new T.Shape()
  if(smooth) {
    const c=new T.SplineCurve([...coords,coords[0]].map(([x,y])=>new T.Vector2(x,y)))
    const ps=c.getPoints(coords.length*6)
    s.moveTo(ps[0].x,ps[0].y); ps.slice(1).forEach(p=>s.lineTo(p.x,p.y))
  } else {
    s.moveTo(coords[0][0],coords[0][1]); coords.slice(1).forEach(([x,y])=>s.lineTo(x,y))
  }
  s.closePath(); return s
}
export function hole(s:T.Shape,x:number,y:number,r:number) {
  const h=new T.Path(); h.absarc(x,y,r,0,TAU,true); s.holes.push(h)
}
export function diskShape(r:number){const s=new T.Shape();s.absarc(0,0,r,0,TAU,false);return s}
export function extrusion(s:T.Shape,depth:number,b=.012) {
  return new T.ExtrudeGeometry(s,{depth,bevelEnabled:b>0,bevelSegments:2,steps:1,bevelSize:b,bevelThickness:b,curveSegments:20})
}
export function cylinder(r:number,h:number,n=64,r2=r) {
  const g=new T.CylinderGeometry(r,r2,h,n); g.rotateX(Math.PI/2); return g
}
export function torus(r:number,w:number,n=96){return new T.TorusGeometry(r,w,8,n)}
export function turned(profile:number[][],n=160) {
  const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),n)
  g.rotateX(Math.PI/2); return g
}
export function washer(inner:number,outer:number,z:number,h:number,b=.015) {
  return turned([[inner,z],[outer-b,z],[outer,z+b],[outer,z+h-b],[outer-b,z+h],[inner,z+h],[inner,z]])
}
export function radialArray(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,n:number,at:(index:number,obj:T.Object3D)=>void) {
  const inst=new T.InstancedMesh(g,m,n), temp=new T.Object3D()
  for(let i=0;i<n;i++){temp.position.set(0,0,0);temp.rotation.set(0,0,0);temp.scale.set(1,1,1);at(i,temp);temp.updateMatrix();inst.setMatrixAt(i,temp.matrix)}
  parent.add(inst); return inst
}
export function lineTube(points:T.Vector3[],radius:number,segs=48){
  return new T.TubeGeometry(new T.CatmullRomCurve3(points),segs,radius,5,false)
}
export function spiral(r0:number,r1:number,turns:number,z=0,thickness=.014) {
  const pts=Array.from({length:Math.ceil(turns*28)+1},(_,i)=>{
    const t=i/Math.ceil(turns*28),angle=TAU*turns*t
    return new T.Vector3(Math.cos(angle)*(r0+(r1-r0)*t),Math.sin(angle)*(r0+(r1-r0)*t),z)
  })
  return lineTube(pts,thickness,pts.length*2)
}
// Sample both sides of a 20-degree involute between the base and addendum circles.
export function wheelGeometry(teeth:number,pitch:number,depth:number,spokes=5,escape=false) {
  const s=new T.Shape(), step=TAU/teeth, mod=2*pitch/teeth
  const root=pitch-1.16*mod, tip=pitch+.85*mod, base=pitch*Math.cos(Math.PI/9)
  const inv=(r:number)=>{const q=Math.acos(Math.min(1,base/r));return Math.tan(q)-q}
  let first=true
  function add(a:number,r:number){const x=Math.cos(a)*r,y=Math.sin(a)*r;if(first){s.moveTo(x,y);first=false}else s.lineTo(x,y)}
  for(let i=0;i<teeth;i++){
    const t=i*step
    add(t-step*.5,root)
    if(escape){add(t-step*.08,root);add(t+step*.30,tip);add(t+step*.42,tip);add(t+step*.27,root)}
    else{
      for(let j=0;j<4;j++){const r=Math.max(root,base)+(tip-Math.max(root,base))*j/3;add(t-step*.25-inv(pitch)+inv(r),r)}
      for(let j=3;j>=0;j--){const r=Math.max(root,base)+(tip-Math.max(root,base))*j/3;add(t+step*.25+inv(pitch)-inv(r),r)}
      add(t+step*.37,root)
    }
  }
  s.closePath()
  if(spokes>0) {
    const outer=root-pitch*.075,inner=pitch*.22
    for(let i=0;i<spokes;i++){
      const a=i*TAU/spokes+.07,b=(i+1)*TAU/spokes-.07
      const h=new T.Path()
      h.absarc(0,0,outer,a,b,false)
      h.lineTo(Math.cos(b-.16)*inner,Math.sin(b-.16)*inner)
      h.absarc(0,0,inner,b-.16,a+.16,true); h.closePath();s.holes.push(h)
    }
  }
  hole(s,0,0,pitch*.084)
  return extrusion(s,depth,Math.min(.007,mod*.13))
}
