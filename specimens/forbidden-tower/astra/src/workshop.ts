import * as T from 'three'

export type P = [number, number, number]
export const v = (p: P) => new T.Vector3(...p)
export const lerp = T.MathUtils.lerp
let seed = 73521
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export const between = (a: number, b: number) => lerp(a, b, random())
export function canvasMap(w: number,h: number,paint:(ctx:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  paint(canvas.getContext('2d')!)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}
export function finish(color: T.ColorRepresentation, roughness=.72, metalness=0) {
  return new T.MeshStandardMaterial({color,roughness,metalness})
}
export const geo = {
  box: new T.BoxGeometry(1,1,1),
  round: new T.CylinderGeometry(1,1,1,12),
  timber: new T.CylinderGeometry(.95,1,1,20),
  tile: new T.CylinderGeometry(.96,1,1,8),
  sphere: new T.SphereGeometry(1,12,8),
  pebble: new T.IcosahedronGeometry(1,0),
  foliage: new T.IcosahedronGeometry(1,1),
  hex: new T.CylinderGeometry(1,1,1,6),
  cone: new T.ConeGeometry(1,1,10)
}
export function profile(points: P[] | number[][],segments=20) {
  return new T.LatheGeometry(points.map(p=>new T.Vector2(p[0],p[1])),segments)
}
export function relief(draw:(s:T.Shape)=>void,depth:number) {
  const s=new T.Shape();draw(s)
  const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:6})
  g.translate(0,0,-depth/2)
  return g
}

// Upper roofs release first. Reversing the sequence seats each supporting joint first.
export function insertion(progress:number,travelY:number) {
  const delay=.14*(1-Math.min(1,travelY/13.85))
  const t=T.MathUtils.clamp((progress-delay)/(1-delay),0,1)
  return t<.08?t*t/.08:t
}

export interface Part {
  name:string
  travel:P
  anchor?:P
  phase?:number
  transform:T.Matrix4
}
type Item={base:T.Matrix4,part:Part,color?:T.Color}
type Batch={g:T.BufferGeometry,m:T.Material,items:Item[],mesh?:T.InstancedMesh,moving:number[],sway:number[]}
export class Workshop {
  parts:Part[]=[]
  batches=new Map<string,Batch>()
  private matrix=new T.Matrix4()
  private helper=new T.Object3D()
  private last=-1
  private meshes:{mesh:T.Mesh,part:Part}[]=[]
  constructor(public scene:T.Object3D) {}
  part(name:string,travel:P=[0,0,0],anchor?:P) {
    const part:Part={name,travel,anchor,phase:anchor?between(0,6):0,transform:new T.Matrix4()}
    this.parts.push(part)
    return part
  }
  put(p:Part,g:T.BufferGeometry,m:T.Material,xyz:P,scale:P=[1,1,1],rot:P=[0,0,0],color?:T.ColorRepresentation,quat?:T.Quaternion){
    const key=g.uuid+m.uuid
    let batch=this.batches.get(key)
    if(!batch){batch={g,m,items:[],moving:[],sway:[]};this.batches.set(key,batch)}
    this.helper.position.set(...xyz)
    this.helper.scale.set(...scale)
    this.helper.rotation.set(...rot,'YXZ')
    if(quat)this.helper.quaternion.copy(quat)
    this.helper.updateMatrix()
    const index=batch.items.length
    batch.items.push({base:this.helper.matrix.clone(),part:p,color:color===undefined?undefined:new T.Color(color)})
    if(p.travel.some(n=>n!==0)||p.anchor)batch.moving.push(index)
    if(p.anchor)batch.sway.push(index)
  }
  box(p:Part,m:T.Material,xyz:P,size:P,ry=0,color?:T.ColorRepresentation){
    this.put(p,geo.box,m,xyz,size,[0,ry,0],color)
  }
  stick(p:Part,m:T.Material,a:P,b:P,rx:number,rz=rx,g:T.BufferGeometry=geo.round,color?:T.ColorRepresentation){
    const d=v(b).sub(v(a)),len=d.length()
    if(len<.00001)return
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.divideScalar(len))
    this.put(p,g,m,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[rx,len,rz],[0,0,0],color,q)
  }
  unique(p:Part,g:T.BufferGeometry,m:T.Material){
    const mesh=new T.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true
    this.scene.add(mesh);this.meshes.push({mesh,part:p});return mesh
  }
  build(){
    for(const b of this.batches.values()){
      const mesh=new T.InstancedMesh(b.g,b.m,b.items.length)
      mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false
      b.items.forEach((item,i)=>{mesh.setMatrixAt(i,item.base);if(item.color)mesh.setColorAt(i,item.color)})
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      b.mesh=mesh;this.scene.add(mesh)
    }
  }
  update(progress:number,time:number){
    const changed=Math.abs(this.last-progress)>1e-7
    for(const p of this.parts){
      if(!changed&&!p.anchor)continue
      const [x,y,z]=p.travel
      const fraction=insertion(progress,y)
      p.transform.makeTranslation(x*fraction,y*fraction,z*fraction)
      if(p.anchor){
        const [ax,ay,az]=p.anchor
        const a=.027*Math.sin(time*1.1+(p.phase||0))
        this.matrix.makeRotationZ(a)
        p.transform.multiply(new T.Matrix4().makeTranslation(ax,ay,az)).multiply(this.matrix)
          .multiply(new T.Matrix4().makeTranslation(-ax,-ay,-az))
      }
    }
    for(const b of this.batches.values()){
      const indices=changed?b.moving:b.sway
      if(!indices.length)continue
      for(const i of indices)b.mesh!.setMatrixAt(i,this.matrix.multiplyMatrices(b.items[i].part.transform,b.items[i].base))
      b.mesh!.instanceMatrix.needsUpdate=true
    }
    if(changed)for(const {mesh,part} of this.meshes)mesh.position.set(...part.travel).multiplyScalar(insertion(progress,part.travel[1]))
    this.last=progress
  }
}
