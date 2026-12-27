import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
export {T};
export const TAU=Math.PI*2, clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp;
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function rand(seed=31){let a=seed>>>0;return ()=>((a=(Math.imul(1664525,a)+1013904223)>>>0)/4294967296);}
export const mat=(color,metalness=0,roughness=.7,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
export const unlit=(color,extra={})=>new T.MeshBasicMaterial({color,...extra});
export function group(parent){const o=new T.Group();if(parent)parent.add(o);return o;}
export function mesh(parent,geo,material,x=0,y=0,z=0){
 const o=new T.Mesh(geo,material);o.position.set(x,y,z);parent.add(o);return o;
}
export function box(parent,w,h,d,material,x=0,y=0,z=0){return mesh(parent,new T.BoxGeometry(w,h,d),material,x,y,z);}
export function ball(parent,r,material,x=0,y=0,z=0,scale=[1,1,1],detail=1){
 const o=mesh(parent,new T.IcosahedronGeometry(r,detail),material,x,y,z);o.scale.set(...scale);return o;
}
export function round(parent,r,material,x=0,y=0,z=0,s=[1,1,1]){
 const o=mesh(parent,new T.SphereGeometry(r,28,20),material,x,y,z);o.scale.set(...s);return o;
}
export function rod(parent,a,b,r,material,sides=10,r2=r){
 const d=b.clone().sub(a);const o=mesh(parent,new T.CylinderGeometry(r2,r,d.length(),sides),material);
 o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;
}
export function tube(parent,points,r,material,seg=52){
 const curve=new T.CatmullRomCurve3(points);return mesh(parent,new T.TubeGeometry(curve,seg,r,8,false),material);
}
export function ring(parent,r,thick,material,segments=128){
 return mesh(parent,new T.TorusGeometry(r,thick,8,segments),material);
}
export function canvasTexture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx;}
export function environment(renderer,scene){
 const gen=new T.PMREMGenerator(renderer),room=new RoomEnvironment();const rt=gen.fromScene(room,.035);
 scene.environment=rt.texture;scene.environmentIntensity=.65;room.dispose();gen.dispose();return rt;
}
export function light(scene,color,intensity,x,y,z){const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);return l;}
export function oriented(parent,geo,material,entries){
 const m=new T.InstancedMesh(geo,material,entries.length),dummy=new T.Object3D(),color=new T.Color();
 entries.forEach((e,i)=>{dummy.position.copy(e.p);dummy.quaternion.copy(e.q||new T.Quaternion());dummy.scale.copy(e.s||v(1,1,1));dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(e.c!==undefined)m.setColorAt(i,color.set(e.c));});
 m.computeBoundingSphere();parent.add(m);return m;
}
export function gem(parent,coords,faces,material){
 const a=[];faces.forEach(f=>{for(let j=1;j<f.length-1;j++)[f[0],f[j],f[j+1]].forEach(i=>a.push(...coords[i]));});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();return mesh(parent,g,material);
}
export function roundRectLoop(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.stroke();}
