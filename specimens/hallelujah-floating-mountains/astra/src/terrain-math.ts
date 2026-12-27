import * as T from 'three'
export const TAU = 2 * Math.PI
export const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
export const clamp = (v:number,a=0,b=1) => Math.max(a, Math.min(b,v))
export const mix = (a:number,b:number,t:number) => a+(b-a)*t
export function rng(s:number) {
  return () => { s=(s+0x6d2b79f5)|0; let n=Math.imul(s^s>>>15,1|s); n=n+Math.imul(n^n>>>7,61|n)^n; return ((n^n>>>14)>>>0)/4294967296 }
}
const table = Float32Array.from({length:128*128},rng(9521))
function grid(x:number,y:number){return table[(x&127)+((y&127)<<7)]}
export function noise(x:number,y:number){
  const a=Math.floor(x),b=Math.floor(y)
  let u=x-a,v=y-b; u=u*u*(3-2*u); v=v*v*(3-2*v)
  return mix(mix(grid(a,b),grid(a+1,b),u),mix(grid(a,b+1),grid(a+1,b+1),u),v)
}
export const fb=(x:number,y:number)=>noise(x,y)*.54+noise(x*2.05+6,y*2.05)*.27+noise(x*4.12,y*4.12+8)*.13+noise(x*8.3,y*8.3)*.06
export class Geometry {
  pos:number[]=[]; uv:number[]=[]; col:number[]=[]; ix:number[]=[]
  point(p:T.Vector3,u=0,v=0,col=new T.Color(1,1,1)){this.pos.push(p.x,p.y,p.z);this.uv.push(u,v);this.col.push(col.r,col.g,col.b);return this.pos.length/3-1}
  tri(a:number,b:number,c:number){this.ix.push(a,b,c)}
  mesh(){
    const g=new T.BufferGeometry()
    for(const [key,arr,size] of [['position',this.pos,3],['uv',this.uv,2],['color',this.col,3]] as const)g.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    g.setIndex(this.ix);g.computeVertexNormals();return g
  }
  stem(path:T.Vector3[],radii:number[],col:T.Color,sides=5){
    const start=this.pos.length/3
    for(let j=0;j<path.length;j++){
      const dir=path[Math.min(path.length-1,j+1)].clone().sub(path[Math.max(j-1,0)]).normalize()
      const x=dir.clone().cross(Math.abs(dir.z)<.85?V(0,0,1):V(0,1,0)).normalize(),z=dir.clone().cross(x)
      for(let i=0;i<=sides;i++){
        const a=TAU*i/sides;this.point(path[j].clone().addScaledVector(x,Math.cos(a)*radii[j]).addScaledVector(z,Math.sin(a)*radii[j]),i/sides,j*.3,col)
        if(j&&i){const q=start+j*(sides+1)+i;this.tri(q-sides-2,q-sides-1,q);this.tri(q-sides-2,q,q-1)}
      }
    }
  }
}
export function tiled(data:Uint8ClampedArray,size:number,color=false){
  const cv=document.createElement('canvas');cv.width=cv.height=size
  const ctx=cv.getContext('2d')!,img=ctx.createImageData(size,size);img.data.set(data);ctx.putImageData(img,0,0)
  const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
  if(color)t.colorSpace=T.SRGBColorSpace
  return t
}
// A periodic relief field is shared by the albedo, tangent normals, roughness and mineral glow.
export function cliffMaps(){
  const n=512,h=new Float32Array(n*n),c=new Uint8ClampedArray(n*n*4),nm=new Uint8ClampedArray(c.length),r=new Uint8ClampedArray(c.length),e=new Uint8ClampedArray(c.length)
  const random=rng(17)
  const periodic=(x:number,y:number,sx:number,sy:number)=> {
    const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b)
    const f=(i:number,j:number)=>grid((i%sx+sx)%sx,(j%sy+sy)%sy)
    return mix(mix(f(i,j),f(i+1,j),a),mix(f(i,j+1),f(i+1,j+1),a),b)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,idx=x+y*n,k=idx*4
    const broad=periodic(u*7,v*4,7,4),warp=periodic(u*14,v*7,14,7),w=u+.022*warp+.009*broad
    const flutes=periodic(w*46,v*8,46,8),grit=periodic(w*113,v*68,113,68),fine=random()
    const bed=(v*11+.3*broad+.20*warp+.08*flutes)%1
    const shelf=Math.pow(1-bed,6),split=Math.pow(clamp((.38-flutes)*3.7),2)
    const val=.42*broad+.3*flutes+.18*grit+.1*fine
    h[idx]=.55*flutes+.2*grit+.085*fine+.17*shelf-.32*split
    const warm=clamp((warp-.35)*1.8)
    c[k]=66+val*99+warm*21+shelf*17-split*24;c[k+1]=72+val*91+warm*9+shelf*12-split*23;c[k+2]=73+val*78-warm*5+shelf*8-split*19;c[k+3]=255
    const rough=167+57*val-35*shelf;r.set([rough,rough,rough,255],k)
    const glow=clamp((grit-.68)*8)*clamp((shelf-.71)*6)*clamp((warp-.56)*5)
    e.set([glow*54,glow*168,glow*234,255],k)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(h[y*n+((x+1)%n)]-h[y*n+((x+n-1)%n)])*3.7,dy=(h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x])*3.7
    const l=127.5/Math.hypot(dx,dy,1);nm.set([127.5-dx*l,127.5+dy*l,127.5+l,255],4*(y*n+x))
  }
  return {map:tiled(c,n,true),normalMap:tiled(nm,n),roughnessMap:tiled(r,n),emissiveMap:tiled(e,n,true)}
}
