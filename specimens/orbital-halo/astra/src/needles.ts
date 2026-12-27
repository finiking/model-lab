import * as T from 'three'
import type {AtmosUniforms} from './sky'
import {random,TAU} from './math'
// Draw individual branchlets in depth order. Three crossed crown planes retain
// their silhouette as the observer circles a tree at the edge of the fjord.
export function conifers(seed:number,u:AtmosUniforms){
  const r=random(seed),c=document.createElement('canvas');c.width=224;c.height=480
  const g=c.getContext('2d')!,axis=112
  g.lineCap='round'
  function stroke(x:number,y:number,u:number,v:number,color:string,width:number){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  stroke(axis-1,477,axis+1,26,'#4b4134',4.2);stroke(axis-2,475,axis,178,'#92816a',1.3)
  for(let tier=0;tier<32;tier++){
    const h=tier/32,by=437-421*h,spread=(1-h)**.83*96*(.79+.20*r()),az=r()*TAU
    const branches=Array.from({length:7},(_,i)=>az+i*TAU/7+(r()-.5)*.45).sort((a,b)=>Math.sin(a)-Math.sin(b))
    for(const a of branches){
      const depth=Math.sin(a),length=spread*(.68+.39*r()),dx=Math.cos(a)*length,dy=(12+length*.24)*(1-h*.65)+depth*length*.21
      const x0=axis+2*Math.sin(h*9),y0=by+(r()-.5)*8,tx=x0+dx,ty=y0+dy
      g.strokeStyle=depth<0?'#25372d':'#4d503b';g.lineWidth=1.25+2*(1-h);g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(x0+dx*.65,y0+dy*.47-5,tx,ty);g.stroke()
      for(let k=0;k<14;k++){
        const f=(k+.2+r()*.65)/14,x=x0+dx*f,y=y0+dy*f-5*Math.sin(f*Math.PI)
        const size=(.4+1-h)*(.68+.5*r())*(9+8*(1-f)),side=r()>.5?1:-1
        const ex=x+side*size*(.4+.6*r())+dx*.09,ey=y+size*(.2+.55*r())
        const tint=depth*.53+Math.cos(a+2)*.56+r()*.50+f*.32-.20
        const red=Math.round(49+33*tint),green=Math.round(63+30*tint),blue=Math.round(53+18*tint)
        const tone='rgb('+red+','+green+','+blue+')'
        stroke(x,y,ex,ey,tone,.95+1.4*(1-h))
        for(let n=0;n<6;n++){
          const t=n/6,nx=x+(ex-x)*t,ny=y+(ey-y)*t
          stroke(nx,ny,nx+side*(2+4*r()),ny-1.5-5*r(),tone,1.1)
        }
      }
    }
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  const mat=new T.MeshBasicMaterial({map:t,alphaTest:.29,side:T.DoubleSide})
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.fragmentShader='uniform float uNight,uEclipse;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
       float needles=.72+.47*vMapUv.y+.40*(1.-vMapUv.x)*vMapUv.y;
       diffuseColor.rgb*=needles*mix(vec3(.89,.94,.91),vec3(.075,.12,.26),uNight)*(1.-uEclipse*.77);`)
  }
  const pos:number[]=[],uv:number[]=[],norm:number[]=[],indices:number[]=[]
  for(let j=0;j<3;j++){
    const a=j*Math.PI/3,x=.26*Math.cos(a),z=.26*Math.sin(a),i=j*4
    pos.push(-x,0,-z,x,0,z,x,1,z,-x,1,-z);uv.push(0,0,1,0,1,1,0,1)
    for(let k=0;k<4;k++)norm.push(0,1,0)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices)
  return {geo,mat}
}
