import * as T from 'three'
import {noise,random} from './math'
function canvas(size:number){ const c=document.createElement('canvas'); c.width=c.height=size; return c }
function texture(c:HTMLCanvasElement, color=false) {
  const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=8
  if(color)t.colorSpace=T.SRGBColorSpace
  return t
}
// All four maps derive from the same engraved panel layout so their features register.
export function titaniumMaps(){
  const s=512, height=canvas(s),ctx=height.getContext('2d')!,rng=random(835)
  ctx.fillStyle='#888'; ctx.fillRect(0,0,s,s)
  for(let i=0;i<24;i++){
    const x=Math.floor(rng()*16)*32,y=Math.floor(rng()*16)*32,w=(1+Math.floor(rng()*4))*32,h=(1+Math.floor(rng()*5))*32
    ctx.strokeStyle='#464646';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w-8,y);ctx.lineTo(x+w,y+8);ctx.lineTo(x+w,y+h);ctx.stroke()
    ctx.fillStyle='#545454';for(let k=0;k<4;k++)ctx.fillRect(x+4+k*3,y+4,1.3,7)
  }
  const maps=Array.from({length:4},()=>canvas(s)),im=maps.map(c=>c.getContext('2d')!.createImageData(s,s))
  const relief=ctx.getImageData(0,0,s,s).data
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const i=(y*s+x)*4,v=relief[i]/255,n=rng(),brush=noise(x*.78,y*.008)
    const grey=103+v*92+brush*21+n*9
    const dx=(relief[((x+1)%s+y*s)*4]-relief[((x+s-1)%s+y*s)*4])*.60
    const dy=(relief[(x+((y+1)%s)*s)*4]-relief[(x+((y+s-1)%s)*s)*4])*.60
    const r=127+(1-v)*40+brush*37
    const signal=x%128>=21&&x%128<=22&&y%256>14&&y%256<24
    const values=[[grey*.94,grey*.99,grey*1.04],[128-dx,128+dy,248],[r,r,r],signal?[34,124,190]:[0,0,0]]
    for(let j=0;j<4;j++){im[j].data.set([...values[j],255],i)}
  }
  maps.forEach((c,i)=>c.getContext('2d')!.putImageData(im[i],0,0))
  return {map:texture(maps[0],true),normalMap:texture(maps[1]),roughnessMap:texture(maps[2]),emissiveMap:texture(maps[3],true)}
}

// A periodic granite relief supplies the grain, cleavage planes and tangent slopes.
export function bedrockMaps(){
  const size=512,relief=new Float32Array(size*size),rng=random(782),palette=canvas(size),normal=canvas(size)
  const ca=palette.getContext('2d')!,cn=normal.getContext('2d')!,albedo=ca.createImageData(size,size),slopes=cn.createImageData(size,size)
  function periodic(x:number,y:number,f:number){
    const u=x/size,v=y/size
    return (noise(u*f,v*f)*(1-u)+noise((u-1)*f,v*f)*u)*(1-v)+(noise(u*f,(v-1)*f)*(1-u)+noise((u-1)*f,(v-1)*f)*u)*v
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const n=periodic(x,y,7),fine=periodic(x,y,37),split=periodic(x,y,14),grain=rng()
    const seam=Math.abs(Math.sin(x/size*Math.PI*8+y/size*Math.PI*18+n*6.8+fine*.5))
    const crack=Math.exp(-seam*(12+10*split)),vein=Math.exp(-Math.abs(seam-.12)*19)*(split>.51?1:0)
    const h=.47*n+.25*fine+.14*grain-.27*crack+.12*vein,i=(x+y*size)*4
    relief[x+y*size]=h
    const grey=132+n*48+fine*31+grain*28-crack*47+vein*34
    albedo.data.set([grey+5*split,grey,grey+4*(1-split),255],i)
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(relief[((x+1)%size)+y*size]-relief[((x+size-1)%size)+y*size])*2.6
    const dy=(relief[x+((y+1)%size)*size]-relief[x+((y+size-1)%size)*size])*2.6
    const k=1/Math.hypot(dx,dy,1)
    slopes.data.set([128-127*dx*k,128+127*dy*k,128+127*k,255],(x+y*size)*4)
  }
  ca.putImageData(albedo,0,0);cn.putImageData(slopes,0,0)
  return {map:texture(palette,true),normalMap:texture(normal)}
}
