import * as T from 'three'
import {Workshop,V,type Palette,TAU} from './craft'

export function paintedBeam(){
 const c=document.createElement('canvas');c.width=1024;c.height=96;const g=c.getContext('2d')!
 g.fillStyle='#215454';g.fillRect(0,0,1024,96);g.lineCap='round'
 for(const y of [4,90]){g.fillStyle='#bc8c3d';g.fillRect(0,y,1024,3);g.fillStyle='#844235';g.fillRect(0,y+3,1024,2)}
 for(let k=0;k<8;k++){g.save();g.translate(64+128*k,48);g.strokeStyle='#dcaf65';g.lineWidth=2.5
  for(const sign of [-1,1]){g.save();g.scale(sign,1);g.beginPath();g.moveTo(5,9);g.bezierCurveTo(20,9,17,-7,33,-11);g.bezierCurveTo(53,-16,52,5,38,5);g.bezierCurveTo(32,4,36,-4,42,-2);g.stroke();g.beginPath();g.moveTo(7,13);g.bezierCurveTo(26,17,31,7,44,9);g.bezierCurveTo(63,12,62,-9,61,-13);g.stroke();g.restore()}
  g.fillStyle='#b95d3b';g.beginPath();g.moveTo(-10,0);g.lineTo(0,-17);g.lineTo(10,0);g.lineTo(0,17);g.closePath();g.fill();g.stroke();g.fillStyle='#ead49b';g.fillRect(-2,-3,4,6);g.restore()
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return new T.MeshStandardMaterial({map:t,roughness:.65,emissiveMap:t,emissive:0xd8af65,emissiveIntensity:.18})
}
export function hangingLantern(w:Workshop,m:Palette,scarlet:T.Material,x:number,y:number,z:number,s:number){
 const put=(kind:'cyl'|'orb'|'tip',mat:T.Material,dy:number,a:number,b:number,c:number)=>w.add(kind,mat,x,y+dy*s,z,a*s,b*s,c*s)
 put('cyl',m.brass,-.17,.028,.34,.028);put('cyl',m.gold,-.39,.26,.10,.26);put('orb',scarlet,-.69,.32,.34,.32)
 for(let i=0;i<8;i++){const a=i*TAU/8,dir=V(Math.cos(a),0,Math.sin(a)),center=V(x,y-.69*s,z)
  let prev=center.clone().addScaledVector(dir,.19*s).add(V(0,.28*s,0))
  for(let k=1;k<=4;k++){const t=k/4,pt=center.clone().addScaledVector(dir,(.19+.14*Math.sin(t*Math.PI))*s).add(V(0,(.28-.56*t)*s,0));w.rod(prev,pt,.014*s,m.gold);prev=pt}}
 put('cyl',m.gold,-.99,.23,.075,.23);put('tip',m.red,-1.15,.059,.27,.059)
}
export function ridgeBeast(w:Workshop,m:Palette,at:T.Vector3,side:number,scale:number){
 const pt=(x:number,y:number,z=0)=>at.clone().add(V(side*x*scale,y*scale,z*scale)),seg=(a:number[],b:number[],r:number)=>w.rod(pt(a[0],a[1],a[2]),pt(b[0],b[1],b[2]),r*scale,m.gold)
 const profile=[[-.31,.11],[-.13,.36],[.07,.40],[.24,.60],[.15,.84],[-.04,.90]]
 for(let i=1;i<profile.length;i++)seg(profile[i-1],profile[i],.17-i*.014)
 for(let i=0;i<3;i++){const p=pt(.14-i*.116,.52-i*.061);w.add('tip',m.gold,p.x,p.y,p.z,.067*scale,.30*scale,.079*scale)}
 seg([.12,.71],[.36,.68],.064);seg([.08,.64],[.29,.60],.045)
}
export function needles(){
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!
 const spray=(x:number,y:number,angle:number,len:number,green:number,depth:number)=>{
  const dx=Math.cos(angle),dy=Math.sin(angle);g.strokeStyle=depth>0?'#4b4c36':`rgb(${32+green},${47+green},${37+green})`;g.lineWidth=depth>0?1.7:.83;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx*len,y+dy*len);g.stroke()
  if(depth===0)return
  for(let i=1;i<=7;i++)for(const side of [-1,1]){const t=i/8,s=.31+.62*(1-t),a=angle+side*(.36+.60*t);spray(x+dx*t*len,y+dy*t*len,a,len*(.19+.40*s),green+i*2,depth-1)}
 }
 for(let i=0;i<9;i++)spray(64,110,-Math.PI/2+(i-4)*.26,72+(i%3)*5,6+i,2)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return new T.MeshStandardMaterial({map:t,side:T.DoubleSide,alphaTest:.26,roughness:.91,metalness:0})
}
