import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const v = (x:number,y:number,z:number) => new T.Vector3(x,y,z)
export type Point = [number,number,number]
export type Parent = T.Object3D
export const TAU = Math.PI * 2
let seed = 12208
export function random() { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 }
function canvasMap(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void) {
  const el = document.createElement('canvas'); el.width=w; el.height=h
  paint(el.getContext('2d')!)
  const map=new T.CanvasTexture(el); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4
  return map
}
function brush(warm=false) {
  const map=canvasMap(256,256,c=>{
    c.fillStyle=warm?'#c79679':'#c5c9c9';c.fillRect(0,0,256,256)
    for(let i=0;i<4300;i++){
      c.fillStyle=random()>.45?'rgba(255,255,242,'+(random()*.18)+')':'rgba(9,15,16,'+(random()*.22)+')'
      c.fillRect(random()*256,random()*256,3+random()*82,.25+random()*.69)
    }
  });map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,2);return map
}
const brushed=brush(), spun=brush(true)
function metal(color:number,roughness=.34,metalness=.76,map:T.Texture|null=brushed) {
 return new T.MeshStandardMaterial({color,roughness,metalness,map,side:T.DoubleSide})
}
export const mat={
 steel:metal(0xc2cbd2), light:metal(0xf0f1e9,.24), satin:metal(0x80929c,.44), dark:metal(0x4a555e,.33),
 black:metal(0x222b31,.5,.60), rubber:metal(0x202529,.82,.09,null), edge:metal(0xe1ded0,.24),
 copper:metal(0xd99260,.33,.74,spun), gold:metal(0xbba475,.32), bronze:metal(0x925638,.39,.73,spun),
 blue:metal(0x37879f,.34,.53), teal:metal(0x337d71,.32,.59), orange:metal(0xe3833c,.43,.36),
 ice:metal(0xb8d7e1,.63,.29), hot:metal(0xe1a074,.33,.64,spun)
}
export function studioMap() {
 const w=384,h=192,data=new Float32Array(w*h*4)
 const rects=[[.12,.40,.06,.23,4.5,3.7,2.9],[.34,.27,.11,.04,2.6,3.3,4.1],[.62,.42,.065,.25,6.8,6.4,5.9],[.87,.37,.12,.07,2.5,3.3,4.3],[.73,.73,.19,.025,1.7,1.05,.67]]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,t=1-y/h,i=(y*w+x)*4
   const ambient=.075+.14*Math.max(0,1-t)
   data[i]=ambient;data[i+1]=ambient*1.06;data[i+2]=ambient*1.13;data[i+3]=1
   for(const [cx,cy,rx,ry,r,g,b] of rects){
     const d=Math.max(Math.abs(u-cx)/rx,Math.abs(t-cy)/ry)
     const k=Math.max(0,Math.min(1,(1.16-d)*5))
     data[i]+=r*k;data[i+1]+=g*k;data[i+2]+=b*k
   }
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;return tex
}
export function part(p:Parent,name:string,pos:Point=[0,0,0]){
 const g=new T.Group();g.name=name;g.position.set(...pos);p.add(g);return g
}
export function mesh(p:Parent,g:T.BufferGeometry,m:T.Material,pos:Point=[0,0,0]){
 const o=new T.Mesh(g,m);o.position.set(...pos);p.add(o);return o
}
export function box(p:Parent,d:Point,pos:Point,m:T.Material){return mesh(p,new T.BoxGeometry(...d),m,pos)}
export function cyl(p:Parent,r:number,h:number,pos:Point,m:T.Material,n=36,rBottom=r){
 return mesh(p,new T.CylinderGeometry(r,rBottom,h,n),m,pos)
}
export function ring(p:Parent,r:number,t:number,pos:Point,m:T.Material,axis='y',arc=TAU,segments=80){
 const o=mesh(p,new T.TorusGeometry(r,t,8,segments,arc),m,pos)
 if(axis==='y')o.rotation.x=Math.PI/2;return o
}
export function ball(p:Parent,r:number,pos:Point,m:T.Material){return mesh(p,new T.SphereGeometry(r,20,12),m,pos)}
export function rod(p:Parent,a:Point,b:Point,r:number,m:T.Material,n=16){
 const start=v(...a),delta=v(...b).sub(start)
 const o=cyl(p,r,delta.length(),[0,0,0],m,n);o.position.copy(start.addScaledVector(delta,.5));o.quaternion.setFromUnitVectors(v(0,1,0),delta.normalize());return o
}
export function pipe(p:Parent,coords:Point[],radius:number,m:T.Material,seg=48,sides=12) {
 const curve=new T.CatmullRomCurve3(coords.map(q=>v(...q)))
 return mesh(p,new T.TubeGeometry(curve,seg,radius,sides,false),m)
}
export function collars(p:Parent,coords:Point[],radius:number,count:number,m:T.Material,thickness=.022){
 const path=new T.CatmullRomCurve3(coords.map(q=>v(...q)))
 const set=part(p,'Retention collar set')
 for(let i=0;i<count;i++){
   const t=(i+.5)/count,pos=path.getPointAt(t),dir=path.getTangentAt(t)
   const o=cyl(set,radius,thickness,pos.toArray() as Point,m,20);o.quaternion.setFromUnitVectors(v(0,1,0),dir)
 }
}
export function braid(parent:Parent,coords:Point[],radius:number){
 const group=part(parent,'Woven stainless flex hose'),path=new T.CatmullRomCurve3(coords.map(q=>v(...q)))
 pipe(group,coords,radius*.92,mat.rubber,44,12)
 const count=96,frames=path.computeFrenetFrames(count,false)
 for(const direction of [-1,1])for(let strand=0;strand<4;strand++){
   const points:T.Vector3[]=[]
   for(let i=0;i<=count;i++){
     const t=i/count,a=direction*t*TAU*7+strand*TAU/4
     const r=radius*(1+.055*Math.cos(2*a+strand))
     points.push(path.getPointAt(t).addScaledVector(frames.normals[i],r*Math.cos(a)).addScaledVector(frames.binormals[i],r*Math.sin(a)))
   }
   mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),count,.0068,5,false),direction>0?mat.steel:mat.dark)
 }
 for(const t of [.045,.955]){
   const socket=cyl(group,radius*1.42,.079,path.getPointAt(t).toArray() as Point,mat.gold,6)
   socket.quaternion.setFromUnitVectors(v(0,1,0),path.getTangentAt(t))
 }
}
export function lathe(p:Parent,outline:number[][],m:T.Material,start=0,span=TAU,n=96){
 return mesh(p,new T.LatheGeometry(outline.map(q=>new T.Vector2(q[1],q[0])),n,start,span),m)
}
export function tag(p:Parent,text:string,width:number,height:number,pos:Point,bg='#b35c29',fg='#fff1d9'){
 const map=canvasMap(512,112,c=>{
   c.fillStyle=bg;c.fillRect(0,0,512,112);c.fillStyle=fg;c.font='bold 64px "Arial Narrow",sans-serif'
   c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,59,470)
 })
 return mesh(p,new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map,roughness:.5,metalness:.20,side:T.DoubleSide}),pos)
}
export function gauge(parent:Parent,pos:Point,r:number){
 const p=part(parent,'Analog pressure instrument')
 const body=cyl(p,r,.09,pos,mat.steel);body.rotation.x=Math.PI/2
 const map=canvasMap(192,192,c=>{
   c.fillStyle='#ded9c3';c.fillRect(0,0,192,192);c.translate(96,96)
   for(let i=0;i<33;i++){const a=2.4+i*.145;c.strokeStyle=i>25?'#a7472b':'#262c2e';c.lineWidth=i%4?2:4;c.beginPath();c.moveTo(Math.cos(a)*75,Math.sin(a)*75);c.lineTo(Math.cos(a)*(i%4?68:60),Math.sin(a)*(i%4?68:60));c.stroke()}
   c.strokeStyle='#a43d20';c.lineWidth=5;c.beginPath();c.moveTo(-10,9);c.lineTo(44,-45);c.stroke()
   c.fillStyle='#212c2c';c.beginPath();c.arc(0,0,7,0,TAU);c.fill();c.font='bold 17px monospace';c.textAlign='center';c.fillText('PRESS',0,38)
 })
 mesh(p,new T.CircleGeometry(r*.84,40),new T.MeshStandardMaterial({map,roughness:.55}),[pos[0],pos[1],pos[2]+.047])
 ring(p,r*.91,.014,[pos[0],pos[1],pos[2]+.055],mat.edge,'z',TAU,40)
}
// Batch metal by finish within each moving assembly so small fasteners cost no extra draw calls.
export function batch(root:T.Group,keepers:Set<T.Object3D>){
 root.updateWorldMatrix(true,true)
 const inverse=root.matrixWorld.clone().invert(),byMat=new Map<T.Material,T.BufferGeometry[]>(),remove:T.Mesh[]=[]
 function walk(node:T.Object3D){
   for(const child of node.children){
     if(keepers.has(child))continue
     if(child instanceof T.Mesh && !Array.isArray(child.material)){
       const geo=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone()
       geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,child.matrixWorld))
       if(!geo.attributes.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
       const list=byMat.get(child.material)||[];list.push(geo);byMat.set(child.material,list);remove.push(child)
     }else walk(child)
   }
 }
 walk(root)
 for(const obj of remove){obj.removeFromParent();obj.geometry.dispose()}
 for(const [material,geos] of byMat){
   const geometry=mergeGeometries(geos)!;mesh(root,geometry,material)
   for(const g of geos)g.dispose()
 }
}
