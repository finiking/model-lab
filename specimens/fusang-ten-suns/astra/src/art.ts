import * as T from 'three'

export const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
export const tau = 2*Math.PI
export const {sin,cos,abs,pow,floor,sqrt,PI} = Math
export type P = [number,number,number]
export function rng(seed:number){
  return ()=>{
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
    return seed/4294967296
  }
}
export function noiseMap(size:number,seed:number){
  const random=rng(seed), arr=Float32Array.from({length:size*size},()=>random())
  return (x:number,y:number)=>{
    let i=floor(x),j=floor(y),a=x-i,b=y-j
    a*=a*(3-2*a);b*=b*(3-2*b)
    const mask=size-1
    const nx=(i+1)&mask,ny=((j+1)&mask)*size
    i&=mask;j=(j&mask)*size
    return (arr[i+j]*(1-a)+arr[nx+j]*a)*(1-b)+(arr[i+ny]*(1-a)+arr[nx+ny]*a)*b
  }
}
export function bronzeMaps(maxAniso:number){
  const size=512, n=noiseMap(32,51),random=rng(987), fields=new Float32Array(size*size)
  const maps=Array.from({length:4},()=>{
    const c=document.createElement('canvas')
    c.width=c.height=size
    const ctx=c.getContext('2d')!
    return {c,ctx,im:ctx.createImageData(size,size)}
  })
  const [col,nor,rough,em]=maps.map(m=>m.im.data)
  const noise=(u:number,w:number)=> n(32*u,32*w)*.49+n(64*u,64*w)*.27+n(128*u,128*w)*.15+n(256*u,256*w)*.09
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,w=j/size,k=j*size+i,p=k*4, pat=noise(u,w)
    const grain=random()-.5
    const ripple=sin(tau*(u*15+sin(w*2*tau+3*sin(u*4*tau))*.5+sin(3*tau*u+w*tau)*1.72)+6*pat)
    const splinter=sin(u*246*tau+sin(u*60*tau)*2+pat*29)
    const scar=pow(abs(ripple),12)*(.8*pat+.25)
    const peak=Math.max(0,pat-.51)*3.2
    const a=Math.min(1,Math.max(0,peak*1.8))
    const edge=Math.max(0,.11-abs(pat-.42))*5
    const x=(.8+grain*.32+splinter*.067-scar*.55+edge*.5)
    col[p]=(133-99*a)*x;col[p+1]=(75+28*a)*x;col[p+2]=(38+55*a)*x
    fields[k]=.5*pat+grain*.046+.044*splinter+.12*ripple-scar*.23
    rough[p]=rough[p+1]=rough[p+2]=122+grain*40+60*a+40*scar-60*edge
    const ember=Math.max(0,scar-.69)*.85
    em[p]=255*ember;em[p+1]=96*ember;em[p+2]=2*ember
    for(const d of [col,nor,rough,em])d[p+3]=255
  }
  const height=(i:number,j:number)=>fields[(i & (size-1))+(j & (size-1))*size]
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const p=(j*size+i)*4
    const norm=v((height(i-1,j)-height(i+1,j))*4,(height(i,j-1)-height(i,j+1))*4,1).normalize()
    nor[p]=128+127*norm.x;nor[p+1]=128+127*norm.y;nor[p+2]=128+127*norm.z
  }
  const [map,normalMap,roughnessMap,emissiveMap]=maps.map(({ctx,c,im},i)=>{
    ctx.putImageData(im,0,0)
    const tex=new T.CanvasTexture(c)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=maxAniso
    if(i===0||i===3)tex.colorSpace=T.SRGBColorSpace
    return tex
  })
  const metal=new T.MeshStandardMaterial({map,normalMap,roughnessMap,emissiveMap,metalness:.6,roughness:.98,emissive:0xff8b3a,emissiveIntensity:1.5,normalScale:new T.Vector2(.75,.75)})
  const gold=new T.MeshStandardMaterial({color:0xffbd58,roughness:.59,roughnessMap,metalness:.67,emissive:0xf28318,emissiveIntensity:.24})
  return {metal,gold}
}

// Sweep a varying cross section along a parallel transported frame.
// Keeping all parts of a material in one geometry lets us draw thousands of twigs.
export class Batch{
  pos:number[]=[]; uv:number[]=[]; idx:number[]=[]; col:number[]=[]
  tri(a:number,b:number,c:number){this.idx.push(a,b,c)}
  point(p:T.Vector3,u=0,w=0,c?:T.Color){
    this.pos.push(p.x,p.y,p.z);this.uv.push(u,w)
    if(c)this.col.push(c.r,c.g,c.b)
    return this.pos.length/3-1
  }
  ball(p:T.Vector3,r:number,c?:T.Color){
    const s=this.pos.length/3
    for(const u of [v(r,0,0),v(0,0,-r),v(-r),v(0,0,r),v(0,r,0),v(0,-r,0)])this.point(u.add(p),0,0,c)
    for(let i=0;i<4;i++){this.tri(s+i,s+(i+1)%4,s+4);this.tri(s+i,s+5,s+(i+1)%4)}
  }
  sweep(points:T.Vector3[],radii:number[],sides:number,grain=0,phase=0,c?:T.Color){
    let axis=v(0,0,1),previous=v(),length=0
    const frames:{p:T.Vector3,axis:T.Vector3,bit:T.Vector3,r:number,f:number}[]=[]
    const get=(i:number,a:number,offset=0)=>{
      const {p,axis,bit,r,f}=frames[i]
      const phi=a+f
      const mul=1+grain*(.11*sin(phi*5+phase)+.064*sin(phi*9-1.5*f)+.038*sin(phi*17+phase-f)+.047*sin(a*3+phase))
      return p.clone().addScaledVector(axis,(r*mul+offset)*cos(a)).addScaledVector(bit,(r*mul+offset)*sin(a))
    }
    for(let i=0;i<points.length;i++){
      const p=points[i],tangent=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      if(i===0&&abs(axis.dot(tangent))>.92)axis=v(0,1,0)
      const bit=v().crossVectors(tangent,axis).normalize()
      axis=v().crossVectors(bit,tangent).normalize()
      if(i)length+=p.distanceTo(previous)
      previous=p
      const f=i/points.length*1.85+.18*sin(phase+i/points.length*7)
      frames.push({p,axis,bit,r:radii[i],f})
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides
        const ix=this.point(get(i,a),j/sides*Math.max(1,Math.round(radii[0]*3))+f*.25,length/4,c)
        if(i&&j){this.tri(ix-sides-2,ix-sides-1,ix);this.tri(ix-sides-2,ix,ix-1)}
      }
    }
    return {get,frames}
  }
  tube(points:T.Vector3[],r:number,sides=4,end=r,c?:T.Color){
    this.sweep(points,points.map((_,i)=>r+(end-r)*i/(points.length-1)),sides,0,0,c)
  }
  add(scene:T.Object3D,material:T.Material,cast=false){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    if(this.col.length)g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material);mesh.castShadow=cast;mesh.receiveShadow=cast
    scene.add(mesh)
    return mesh
  }
}
