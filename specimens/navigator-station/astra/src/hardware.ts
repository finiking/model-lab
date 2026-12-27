import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const TAU=Math.PI*2, X=V(1),Y=V(0,1),Z=V(0,0,1);
export const qx=(a:number)=>new T.Quaternion().setFromAxisAngle(X,a);
const identity=new T.Quaternion();
const unit=V(1,1,1);
export function axes(x:T.Vector3,y:T.Vector3,z:T.Vector3){return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));}
export function radial(t:number,r:number,x=0){return V(x,r*Math.cos(t),r*Math.sin(t));}

function clippedBox() {
  const p:number[]=[],uv:number[]=[],ix:number[]=[];
  const vertex=(a:number,b:number,c:number)=>[a,b,c];
  const at=(sign:number,full=false)=>sign*(full?.5:.415);
  function face(verts:number[][],out:number[]){
    const cross=V().fromArray(verts[1]).sub(V().fromArray(verts[0])).cross(V().fromArray(verts[2]).sub(V().fromArray(verts[0])));
    if(cross.dot(V().fromArray(out))<0)verts.reverse();
    const k=p.length/3;for(let i=0;i<verts.length;i++){p.push(...verts[i]);uv.push(i===1||i===2?1:0,i>=2?1:0);}
    for(let i=1;i<verts.length-1;i++)ix.push(k,k+i,k+i+1);
  }
  for(let a=0;a<3;a++)for(const s of [-1,1]){
    const b=(a+1)%3,c=(a+2)%3;
    const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const q=[0,0,0];q[a]=at(s,true);q[b]=at(u);q[c]=at(v);return q;});
    const norm=[0,0,0];norm[a]=s;face(pts,norm);
    for(const sb of [-1,1]){
      const pts=[[-1,0],[1,0],[1,1],[-1,1]].map(([u,t])=>{const q=[0,0,0];q[a]=at(s,t===0);q[b]=at(sb,t===1);q[c]=at(u);return q;});
      const norm=[0,0,0];norm[a]=s;norm[b]=sb;face(pts,norm);
    }
  }
  for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1]){
    face([vertex(at(a,true),at(b),at(c)),vertex(at(a),at(b,true),at(c)),vertex(at(a),at(b),at(c,true))],[a,b,c]);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
export const boxGeo=new T.BoxGeometry(), bevelGeo=clippedBox(), ballGeo=new T.SphereGeometry(1,24,16);
const cyls=new Map<number,T.CylinderGeometry>();
export function cylinderGeo(sides=12){if(!cyls.has(sides))cyls.set(sides,new T.CylinderGeometry(1,1,1,sides,1));return cyls.get(sides)!;}
const rotateZ=new T.Quaternion().setFromAxisAngle(Z,-Math.PI/2);
export function wedge(profile: number[][], angle=TAU, steps=64,capped=false,repeat=1) {
  const p:number[]=[],n:number[]=[],u:number[]=[],ix:number[]=[];
  const add=(x:number,r:number,t:number,nx:number,nr:number,ut:number,vt:number)=>{p.push(x,r*Math.cos(t),r*Math.sin(t));n.push(nx,nr*Math.cos(t),nr*Math.sin(t));u.push(ut,vt);};
  for(let j=0;j<profile.length-1;j++){
    const [x0,r0]=profile[j],[x1,r1]=profile[j+1], len=Math.hypot(x1-x0,r1-r0);
    if(len<1e-7)continue;
    const base=p.length/3;
    for(let i=0;i<=steps;i++){
      const t=(i/steps-.5)*angle;
      add(x0,r0,t,(r0-r1)/len,(x1-x0)/len,i/steps*repeat,0);
      add(x1,r1,t,(r0-r1)/len,(x1-x0)/len,i/steps*repeat,1);
      if(i<steps){const k=base+i*2;ix.push(k,k+2,k+3,k,k+3,k+1);}
    }
  }
  if(capped)for(const s of [-1,1]){
    const t=s*angle/2,base=p.length/3;
    for(const [x,r] of profile.slice(0,-1)){p.push(x,r*Math.cos(t),r*Math.sin(t));n.push(0,-s*Math.sin(t),s*Math.cos(t));u.push(x,r%1);}
    for(let i=1;i<profile.length-2;i++){if(s<0)ix.push(base,base+i,base+i+1);else ix.push(base,base+i+1,base+i);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);return g;
}
export function annulus(x:number,ri:number,ro:number,width:number,segs=64){
  return wedge([[x-width/2,ro],[x+width/2,ro],[x+width/2,ri],[x-width/2,ri],[x-width/2,ro]],TAU,segs,false,Math.max(1,Math.round(ro*1.4)));
}
type Batch={g:T.BufferGeometry,m:T.Material,transforms:T.Matrix4[]};
export class Hardware {
  private groups=new Map<string,Batch>();
  constructor(public parent:T.Object3D){}
  part(g:T.BufferGeometry,m:T.Material,pos=V(),scale=unit,q=identity){
    const key=g.uuid+m.uuid;
    if(!this.groups.has(key))this.groups.set(key,{g,m,transforms:[]});
    this.groups.get(key)!.transforms.push(new T.Matrix4().compose(pos,q,scale));
  }
  box(m:T.Material,p:T.Vector3,size:T.Vector3,q=identity,bevel=false){this.part(bevel?bevelGeo:boxGeo,m,p,size,q);}
  cyl(m:T.Material,p:T.Vector3,r:number,length:number,dir=X,sides=16){
    const q=dir===X?rotateZ:new T.Quaternion().setFromUnitVectors(Y,dir);
    this.part(cylinderGeo(sides),m,p,V(r,length,r),q);
  }
  sphere(m:T.Material,p:T.Vector3,s:T.Vector3){this.part(ballGeo,m,p,s);}
  beam(m:T.Material,a:T.Vector3,b:T.Vector3,r:number,sides=6){
    const d=b.clone().sub(a),l=d.length();this.cyl(m,a.clone().lerp(b,.5),r,l,d.multiplyScalar(1/Math.max(1e-7,l)),sides);
  }
  bar(m:T.Material,a:T.Vector3,b:T.Vector3,w:number,d=w){
    const v=b.clone().sub(a),l=v.length();
    this.box(m,a.clone().lerp(b,.5),V(w,l,d),new T.Quaternion().setFromUnitVectors(Y,v.multiplyScalar(1/Math.max(l,1e-6))));
  }
  finish(){
    const single=new Map<T.Material,T.BufferGeometry[]>();
    for(const {g,m,transforms} of this.groups.values()){
      if(transforms.length>=4){
        const mesh=new T.InstancedMesh(g,m,transforms.length);
        transforms.forEach((mat,i)=>mesh.setMatrixAt(i,mat));mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();this.parent.add(mesh);
      }else{
        if(!single.has(m))single.set(m,[]);
        for(const mat of transforms){const copy=g.clone().applyMatrix4(mat);copy.clearGroups();single.get(m)!.push(copy);}
      }
    }
    for(const [mat,geos] of single){
      const combined=mergeGeometries(geos,false)!;const mesh=new T.Mesh(combined,mat);mesh.castShadow=mesh.receiveShadow=true;this.parent.add(mesh);
      geos.forEach(g=>g.dispose());
    }
    this.groups.clear();
  }
}
