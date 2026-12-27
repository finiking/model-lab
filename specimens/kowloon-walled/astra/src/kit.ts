import * as T from 'three'

export type V = [number, number, number]
export const v = (a:V) => new T.Vector3(...a)
export const assemblyInventory:Record<string,number>={}
export function recordAssembly(type:string){assemblyInventory[type]=(assemblyInventory[type]??0)+1}
export let seed = 19840913
export const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
export const range = (a:number,b:number) => a+(b-a)*rand()
export const pick = <A>(list:A[]) => list[Math.floor(rand()*list.length)]
export function canvas(w:number,h:number) {
  const c = document.createElement('canvas'); c.width=w; c.height=h
  return {canvas:c, ctx:c.getContext('2d')!}
}
export function texture(c:HTMLCanvasElement) {
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
export const painted = new T.MeshStandardMaterial({roughness:.84})
export const steel = new T.MeshStandardMaterial({roughness:.62,metalness:.37})
// Mineral flecks, streaks and oxidation are evaluated in assembly space,
// so patina stays attached to the surfaces when the exhibit separates.
for(const material of [painted,steel]){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 surfacePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
      surfacePoint=(instanceMatrix*vec4(position,1.)).xyz;
    #else
      surfacePoint=position;
    #endif`)
    shader.fragmentShader=`varying vec3 surfacePoint;
    float salt(vec3 P){P=fract(P*.1031);P+=dot(P,P.yzx+33.33);return fract((P.x+P.y)*P.z);}
    float patina(vec3 v){vec3 k=floor(v),f=fract(v);f=f*f*(3.-2.*f);
      return mix(mix(mix(salt(k),salt(k+vec3(1,0,0)),f.x),mix(salt(k+vec3(0,1,0)),salt(k+vec3(1,1,0)),f.x),f.y),
      mix(mix(salt(k+vec3(0,0,1)),salt(k+vec3(1,0,1)),f.x),mix(salt(k+vec3(0,1,1)),salt(k+vec3(1)),f.x),f.y),f.z);}
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float leak=patina(surfacePoint*vec3(7.,.65,7.));float age=patina(surfacePoint*3.);
      diffuseColor.rgb*=.70+.22*age+.21*leak;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.21,.76,.53),smoothstep(.54,.9,age)*.49);
    `)
  }
}
export const lamp = new T.MeshBasicMaterial()
export const unitBox = new T.BoxGeometry(1,1,1)
const cylinder = new T.CylinderGeometry(1,1,1,8)
const round = new T.SphereGeometry(1,12,8)
const obj = new T.Object3D(), up = new T.Vector3(0,1,0)
type Pack={geo:T.BufferGeometry,mat:T.Material,ms:T.Matrix4[],cs:T.Color[]}
export class Parts {
  group=new T.Group()
  packs=new Map<string,Pack>()
  constructor(public name:string, parent?:T.Object3D) {this.group.name=name;parent?.add(this.group)}
  item(geo:T.BufferGeometry, pos:V, size:V, color:T.ColorRepresentation, mat:T.Material=painted,rot?:V|T.Quaternion) {
    const key=geo.uuid+mat.uuid
    if(!this.packs.has(key)) this.packs.set(key,{geo,mat,ms:[],cs:[]})
    const p=this.packs.get(key)!
    obj.position.set(...pos);obj.scale.set(...size)
    if(rot instanceof T.Quaternion)obj.quaternion.copy(rot);else obj.rotation.set(...(rot||[0,0,0] as V))
    obj.updateMatrix();p.ms.push(obj.matrix.clone());p.cs.push(new T.Color(color))
  }
  box(p:V,s:V,c:T.ColorRepresentation,m=painted as T.Material,r?:V){this.item(unitBox,p,s,c,m,r)}
  ball(p:V,s:V,c:T.ColorRepresentation,m=painted as T.Material,r?:V){this.item(round,p,s,c,m,r)}
  tube(a:V,b:V,r:number,c:T.ColorRepresentation,m=steel as T.Material) {
    const d=v(b).sub(v(a)),len=d.length()
    if(len<.0001)return
    const q=new T.Quaternion().setFromUnitVectors(up,d.normalize())
    this.item(cylinder,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r,len,r],c,m,q)
  }
  wire(a:V,b:V,sag:number,r:number,c:string,n=8) {
    let prev=a
    for(let i=1;i<=n;i++){
      const t=i/n,p:V=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t]
      this.tube(prev,p,r,c);prev=p
    }
  }
  finish() {
    this.packs.forEach(({geo,mat,ms,cs})=>{
      const mesh=new T.InstancedMesh(geo,mat,ms.length)
      ms.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,cs[i])})
      mesh.castShadow=mat!==lamp;mesh.receiveShadow=true;mesh.computeBoundingSphere();this.group.add(mesh)
    });this.packs.clear()
  }
}
export function panel(parent:T.Object3D,mat:T.Material,p:V,w:number,h:number,ry=0){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);mesh.position.set(...p);mesh.rotation.y=ry;mesh.receiveShadow=true;parent.add(mesh);return mesh
}
export function faceMat(c:HTMLCanvasElement,light=false) {
  return light?new T.MeshBasicMaterial({map:texture(c)}):new T.MeshStandardMaterial({map:texture(c),roughness:.9})
}
export function label(parent:T.Object3D,txt:string,p:V,w:number,h:number,fg='#ffcc89',bg='#303c38',rot=0) {
  const {canvas:c,ctx:g}=canvas(640,120)
  g.fillStyle=bg;g.fillRect(0,0,640,120)
  g.strokeStyle=fg;g.lineWidth=2;g.strokeRect(7,6,626,108)
  g.font='bold 70px "Songti TC","Songti SC",serif';g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle'
  g.fillText(txt,320,63,604);return panel(parent,faceMat(c,true),p,w,h,rot)
}
export function poly(parent:T.Object3D,points:V[],faces:number[][],mat:T.Material){
  const vertices:number[]=[]
  for(const face of faces) for(let j=1;j<face.length-1;j++)for(const i of [face[0],face[j],face[j+1]])vertices.push(...points[i])
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals()
  const mesh=new T.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh
}
export function glowMap() {
  const {canvas:c,ctx:g}=canvas(128,128),grad=g.createRadialGradient(64,64,0,64,64,64)
  for(const [s,color] of [[0,'rgba(255,255,255,1)'],[.12,'rgba(255,255,255,.65)'],[.32,'rgba(255,255,255,.19)'],[1,'rgba(255,255,255,0)']] as const)grad.addColorStop(s,color)
  g.fillStyle=grad;g.fillRect(0,0,128,128);return texture(c)
}
export const glows=glowMap()
export function halo(parent:T.Object3D,p:V,color:string,size:number,opacity:number) {
  const spr=new T.Sprite(new T.SpriteMaterial({map:glows,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
  spr.position.set(...p);spr.scale.set(size,size,1);parent.add(spr);return spr
}
