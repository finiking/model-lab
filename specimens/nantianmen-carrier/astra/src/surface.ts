import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type P = [number,number]
export type V = [number,number,number]
export type Mat = T.Material
export type Mood = 'terminator'|'aurora'|'combat'
export function rng(seed:number){
  return ()=> ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function canvas(w:number,h:number) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{willReadFrequently:true})!
}
export function paint(c:CanvasRenderingContext2D,srgb=false,tile=false,aniso=8) {
  const m=new T.CanvasTexture(c.canvas)
  if(srgb)m.colorSpace=T.SRGBColorSpace
  if(tile)m.wrapS=m.wrapT=T.RepeatWrapping
  m.anisotropy=aniso
  return m
}
export function panels(aniso:number,hex=false) {
  const N=hex?1024:2048
  const c=canvas(N,N),h=canvas(N,N),r=canvas(N,N),e=canvas(N,N),m=canvas(N,N)
  const rnd=rng(1046)
  const gray=(v:number)=>'rgb('+[v,v,v].join(',')+')'
  for(const [ctx,value] of [[c,228],[h,142],[r,138],[e,0],[m,195]] as const){
    ctx.fillStyle=gray(value);ctx.fillRect(0,0,N,N)
  }
  if(hex){
    const a=N/24,b=N/14
    for(let i=-1;i<18;i++)for(let j=-1;j<16;j++){
      const x=a*i*1.5,y=b*(j+.5*(i%2))
      for(const [ctx,col] of [[c,150+rnd()*88],[h,150],[r,155+rnd()*60]] as const){
        ctx.beginPath()
        for(const [dx,dy] of [[-1,0],[-.5,-1],[.5,-1],[1,0],[.5,1],[-.5,1]])ctx.lineTo(x+a*dx,y+b*dy*.5)
        ctx.closePath()
        ctx.fillStyle=gray(col);ctx.fill()
        ctx.strokeStyle=gray(ctx===r?230:75);ctx.lineWidth=3;ctx.stroke()
      }
    }
  } else {
    // Independently painted panel albedo, recess height, alloy and wear.
    const cell=(x:number,y:number,w:number,l:number)=>{
      const base=207+rnd()*47
      c.fillStyle=gray(base);c.fillRect(x,y,w,l)
      r.fillStyle=gray(108+rnd()*55);r.fillRect(x,y,w,l)
      m.fillStyle=gray(182+rnd()*58);m.fillRect(x,y,w,l)
      for(const ctx of [c,h]){
        ctx.strokeStyle=ctx===c?'#737373':'#333333'
        ctx.lineWidth=1.6;ctx.strokeRect(x+1,y+1,w-2,l-2)
        ctx.fillStyle=ctx===c?'#a4a4a4':'#606060'
        for(let k=7;k<w;k+=15){ctx.fillRect(x+k,y+5,2,2);ctx.fillRect(x+k,y+l-7,2,2)}
      }
      if(rnd()>.45){
        const wx=Math.min(w*.35,56),wy=Math.min(l*.38,65)
        const a=x+w-wx-12,b=y+14
        for(const ctx of [c,h]) {
          ctx.beginPath();ctx.roundRect(a,b,wx,wy,4);ctx.stroke()
          ctx.fillStyle=gray(ctx===c?base*.74:96)
          ctx.fillRect(a+4,b+wy-6,wx*.32,3)
        }
        if(rnd()>.64){
          c.fillStyle='#47484c'
          for(let k=0;k<5;k++)c.fillRect(a+6,b+6+k*4,wx-12,2)
        }
      }
      if(rnd()>.65){
        c.fillStyle=rnd()>.43?'#f0b454':'#ececee';c.fillRect(x+10,y+13,21,4)
        c.fillStyle='#66696d';c.fillRect(x+10,y+20,13,2)
        for(let i=0;i<3;i++)c.fillRect(x+10+i*5,y+25,3,3)
      }
      if(rnd()>.912) {
        e.fillStyle='#b7deff';e.fillRect(x+13,y+l-16,14,4)
      }
      const streak=c.createLinearGradient(x,y,x,y+l*.8)
      streak.addColorStop(0,'rgba(46,36,25,.17)');streak.addColorStop(1,'rgba(75,58,42,0)')
      c.fillStyle=streak;c.fillRect(x+w*.25,y+3,w*rnd()*.5,l*.8)
    }
    for(let i=0;i<N;i+=256)for(let j=0;j<N;j+=256){
      const v=[64,112,160,192][Math.floor(rnd()*4)]
      if(rnd()>.45){
        cell(i,j,256,v);cell(i,j+v,128,256-v);cell(i+128,j+v,128,256-v)
      }else{
        cell(i,j,v,256);cell(i+v,j,256-v,256)
      }
    }
  }
  const heights=h.getImageData(0,0,N,N),out=h.createImageData(N,N)
  const colors=c.getImageData(0,0,N,N),rough=r.getImageData(0,0,N,N)
  const val=(x:number,y:number)=>heights.data[4*((y&N-1)*N+(x&N-1))]
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=(y*N+x)*4
    const noise=(rnd()-.5)*14
    for(let k=0;k<3;k++){colors.data[i+k]+=noise;rough.data[i+k]+=noise*2}
    out.data[i]=128+.8*(val(x-1,y)-val(x+1,y))+noise*.25
    out.data[i+1]=128+.8*(val(x,y+1)-val(x,y-1))+noise*.25
    out.data[i+2]=250;out.data[i+3]=255
  }
  h.putImageData(out,0,0);c.putImageData(colors,0,0);r.putImageData(rough,0,0)
  return {map:paint(c,true,true,aniso),normalMap:paint(h,false,true,aniso),roughnessMap:paint(r,false,true,aniso),metalnessMap:paint(m,false,true,aniso),emissiveMap:paint(e,true,true,aniso)}
}
export function alloy(color:number,metalness=.59,roughness=.49){
  return new T.MeshStandardMaterial({color,metalness,roughness})
}
export function radiant(color:number,strength=1){
  return new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(strength)})
}
export function group(parent:T.Object3D,name=''){
  const g=new T.Group();g.name=name;parent.add(g);return g
}
export function mesh(parent:T.Object3D,geo:T.BufferGeometry,mat:Mat,pos:V=[0,0,0]){
  const o=new T.Mesh(geo,mat)
  o.position.set(...pos);parent.add(o)
  o.castShadow=o.receiveShadow=!!(mat as T.MeshStandardMaterial).isMeshStandardMaterial&&!mat.transparent
  return o
}
const cube=new T.BoxGeometry()
export function box(p:T.Object3D,mat:Mat,pos:V,size:V){
  const o=mesh(p,cube,mat,pos);o.scale.set(...size);return o
}
export function rod(p:T.Object3D,mat:Mat,a:V,b:V,w:number,h=w){
  const d=new T.Vector3(...b).sub(new T.Vector3(...a))
  const o=box(p,mat,[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5],[w,h,d.length()])
  o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.normalize())
  return o
}
export function tube(p:T.Object3D,mat:Mat,pos:V,rt:number,rb:number,height:number,n=12){
  return mesh(p,new T.CylinderGeometry(rt,rb,height,n),mat,pos)
}
// Triangulate a tapered slab with real through apertures, world space grain and chamfered sides.
export function plate(p:T.Object3D,mat:Mat,outline:P[],y:number|((x:number,z:number)=>number),depth:number,bevel=0,bores:P[][]=[],pitch=98,side?:Mat) {
  const height=typeof y==='function'?y:()=>y
  const ring=(points:P[],hole=false)=>{
    const arr=points.map(([x,z])=>new T.Vector2(x,z))
    if(T.ShapeUtils.isClockWise(arr)===hole)arr.reverse()
    return arr
  }
  const loop=ring(outline),holes=bores.map(o=>ring(o,true))
  const f=T.ShapeUtils.triangulateShape(loop,holes), all=[loop,...holes].flat()
  const cx=loop.reduce((a,b)=>a+b.x,0)/loop.length,cz=loop.reduce((a,b)=>a+b.y,0)/loop.length
  const pos:number[]=[],uv:number[]=[]
  const v=(i:number,top=true):V=>{
    const pt=all[i],x=pt.x,z=pt.y, b=top&&i<loop.length?bevel:0
    const xx=x+(cx-x)*b,zz=z+(cz-z)*b
    return [xx,height(xx,zz)-(top?0:depth),zz]
  }
  function face(a:V,b:V,c:V){
    for(const q of [a,b,c]){
      pos.push(...q);uv.push((q[0]+q[1]*.28)/pitch,(q[2]+q[1]*.85)/pitch)
    }
  }
  for(const [a,b,c] of f){
    face(v(c),v(b),v(a))
    if(depth)face(v(a,false),v(b,false),v(c,false))
  }
  function push(material:Mat){
    if(!pos.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals();mesh(p,g,material)
    pos.length=0;uv.length=0
  }
  if(side)push(mat)
  let offset=0
  if(depth)for(const arr of [loop,...holes]){
    for(let j=0;j<arr.length;j++){
      const a=offset+j,b=offset+(j+1)%arr.length
      face(v(b),v(a),v(a,false));face(v(b,false),v(b),v(a,false))
    }
    offset+=arr.length
  }
  push(side||mat)
}
export function poly(p:T.Object3D,mat:Mat,points:V[],pitch=52){
  const pos:number[]=[],uv:number[]=[]
  for(let i=2;i<points.length;i++)for(const q of [points[0],points[i-1],points[i]]){
    pos.push(...q);uv.push((q[0]+q[2])/pitch,(q[1]+q[2]*.5)/pitch)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals();return mesh(p,g,mat)
}
export function batch(p:T.Group){
  const map=new Map<Mat,T.BufferGeometry[]>()
  for(const o of [...p.children])if(o instanceof T.Mesh&&!Array.isArray(o.material)){
    o.updateMatrix()
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    g.applyMatrix4(o.matrix)
    if(!map.has(o.material))map.set(o.material,[])
    map.get(o.material)!.push(g);p.remove(o)
  }
  for(const [mat,geos] of map){
    mesh(p,mergeGeometries(geos,false),mat)
    geos.forEach(g=>g.dispose())
  }
}
export function decal(p:T.Object3D,ctx:CanvasRenderingContext2D,pos:V,width:number,height:number){
  const mat=new T.MeshStandardMaterial({map:paint(ctx,true,false,16),transparent:true,depthWrite:false,metalness:.22,roughness:.52,polygonOffset:true,polygonOffsetUnits:-3,polygonOffsetFactor:-1})
  const o=mesh(p,new T.PlaneGeometry(width,height),mat,pos)
  o.rotation.x=-Math.PI/2
  return o
}
