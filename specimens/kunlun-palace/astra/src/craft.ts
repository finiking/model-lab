import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const TAU=Math.PI*2
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function random(seed=8257){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export const rng=random()
export function surface(points:number[],indices:number[],uvs?:number[],colors?:number[]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs??new Array(points.length/3*2).fill(0),2))
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals();return g
}
type Kind='jade'|'rock'|'gold'|'roof'|'red'|'wood'|'paper'|'pine'
function pbr(kind:Kind,base:string,metalness:number,roughness:number){
  const n=256, r=random(3467+kind.length), maps=[0,1,2,3].map(()=>{const c=document.createElement('canvas');c.width=c.height=n;return c})
  const fields=new Float32Array(n*n),tone=new Float32Array(n*n)
  const rgb=[1,3,5].map(i=>parseInt(base.slice(i,i+2),16))
  const grid=Array.from({length:64*64},()=>r())
  function noise(x:number,y:number){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    const a=(X:number,Y:number)=>grid[(X&63)+((Y&63)<<6)]
    return T.MathUtils.lerp(T.MathUtils.lerp(a(i,j),a(i+1,j),u),T.MathUtils.lerp(a(i,j+1),a(i+1,j+1),u),v)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,u=x/n,v=y/n, broad=noise(u*8,v*8),fine=noise(u*64,v*64)
    let h=.24*broad+.1*fine+.05*r(),s=.87+.15*broad+.08*fine
    if(kind==='rock'){const seams=noise(u*32+2*noise(u*8,v*4),v*4);h+=seams*.76;s=.64+.46*seams+.16*fine+.09*broad}
    if(kind==='jade'){const vein=Math.pow(Math.max(0,Math.cos(TAU*(u*3+v+1.7*broad))),15);s+=.04*broad-.105*vein;h+=vein*.03}
    if(kind==='roof'){const rib=.5+.5*Math.cos(TAU*u*8);const lip=Math.pow(.5+.5*Math.cos(TAU*(v*9+.06*Math.sin(TAU*u*8))),8);h+=.65*rib+.23*lip;s+=.23*rib-.10*lip}
    if(kind==='wood'||kind==='red'){h+=.15*noise(u*48,v*3);s+=.08*noise(u*48,v*3)}
    if(kind==='gold'){h+=.11*Math.sin(TAU*v*29+.3*broad);s+=.055*Math.sin(TAU*v*29)}
    fields[i]=h;tone[i]=s
  }
  const images=maps.map(c=>c.getContext('2d')!.createImageData(n,n))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,k=i*4
    const dx=fields[y*n+((x+1)%n)]-fields[y*n+((x+n-1)%n)],dy=fields[((y+1)%n)*n+x]-fields[((y+n-1)%n)*n+x]
    const normal=V(-dx*3,-dy*3,1).normalize()
    for(let j=0;j<3;j++){images[0].data[k+j]=rgb[j]*tone[i];images[1].data[k+j]=127.5*(1+normal.getComponent(j));images[2].data[k+j]=167+70*fields[i];images[3].data[k+j]=kind==='paper'?185+35*tone[i]:kind==='gold'?17+11*fields[i]:0}
    for(const img of images)img.data[k+3]=255
  }
  const textures=maps.map((canvas,i)=>{canvas.getContext('2d')!.putImageData(images[i],0,0);const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;if(i===0||i===3)t.colorSpace=T.SRGBColorSpace;return t})
  return new T.MeshStandardMaterial({map:textures[0],normalMap:textures[1],normalScale:new T.Vector2(.5,.5),roughnessMap:textures[2],emissiveMap:textures[3],metalness,roughness,side:T.DoubleSide,emissive:kind==='paper'?0xff932d:0x000000,emissiveIntensity:kind==='paper'?1.2:0})
}
export function materials(){
 const jade=pbr('jade','#c8c3ac',.085,.83),rock=pbr('rock','#c6c2ac',.015,.94);rock.vertexColors=true
 const gold=pbr('gold','#dca447',.48,.48),tile=pbr('roof','#c19442',.38,.55),celadon=pbr('roof','#416460',.31,.58),red=pbr('red','#a13d2a',.13,.63),wood=pbr('wood','#472f2a',.1,.73),paper=pbr('paper','#f1b563',.02,.85)
 const pine=pbr('pine','#364e42',0,.92)
 const stoneLine=new T.MeshStandardMaterial({color:0x8b8c7a,roughness:.87}),brass=new T.MeshStandardMaterial({color:0x816037,metalness:.45,roughness:.48}),teal=new T.MeshStandardMaterial({color:0x32605e,roughness:.62,metalness:.14})
 return {jade,rock,gold,tile,celadon,red,wood,paper,pine,stoneLine,brass,teal}
}
export type Palette=ReturnType<typeof materials>
const prims={spray:new T.PlaneGeometry(1,1),box:new T.BoxGeometry(),cyl:new T.CylinderGeometry(1,1,1,12),orb:new T.SphereGeometry(1,10,7),leaf:new T.IcosahedronGeometry(1,1),tip:new T.ConeGeometry(1,1,8),oct:new T.CylinderGeometry(1,1,1,8)}
for(const p of Object.values(prims))p.clearGroups()
export class Workshop{
  private stacks=new Map<T.Material,Map<T.BufferGeometry,T.Matrix4[]>>()
  private shapes=new Map<T.Material,T.BufferGeometry[]>()
  private dummy=new T.Object3D()
  add(form:keyof typeof prims,mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,rotation=0){
    const a=this.dummy;a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.set(0,rotation,0);a.updateMatrix();this.store(prims[form],mat,a.matrix)
  }
  private store(g:T.BufferGeometry,m:T.Material,mat:T.Matrix4){
    if(!this.stacks.has(m))this.stacks.set(m,new Map())
    const map=this.stacks.get(m)!;if(!map.has(g))map.set(g,[]);map.get(g)!.push(mat.clone())
  }
  rod(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,square=false){
    const delta=b.clone().sub(a),d=this.dummy;d.position.copy(a).lerp(b,.5);d.quaternion.setFromUnitVectors(V(0,1,0),delta.clone().normalize());d.scale.set(r,delta.length(),r);d.updateMatrix();this.store(prims[square?'box':'cyl'],m,d.matrix)
  }
  shape(g:T.BufferGeometry,m:T.Material){if(!this.shapes.has(m))this.shapes.set(m,[]);this.shapes.get(m)!.push(g)}
  finish(group:T.Object3D){
    for(const [m,items] of this.stacks)for(const [g,matrices] of items){const mesh=new T.InstancedMesh(g,m,matrices.length);matrices.forEach((mx,i)=>mesh.setMatrixAt(i,mx));mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh)}
    for(const [m,gs] of this.shapes){const g=mergeGeometries(gs);const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);for(const item of gs)item.dispose()}
    this.stacks.clear();this.shapes.clear()
  }
}
