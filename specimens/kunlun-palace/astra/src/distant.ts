import * as T from 'three'
import {TAU,random,surface,V} from './craft'

// Three continuous ranges around the basin. Each ridge has a steep sunward
// escarpment and a rolling shoulder so it still has relief from above.
export function distantRanges(scene:T.Scene){
 const mats:T.ShaderMaterial[]=[],r=random(60233)
 for(let layer=0;layer<3;layer++){
 const radius=106+layer*67,n=912,rows=43,pts:number[]=[],uv:number[]=[],ids:number[]=[],cols:number[]=[]
 const lattice=Float32Array.from({length:128*128},()=>r())
 const noise=(x:number,z:number)=>{const i=Math.floor(x),j=Math.floor(z),t=x-i,u=z-j,fx=t*t*(3-2*t),fz=u*u*(3-2*u),v=(a:number,b:number)=>lattice[(a&127)+(b&127)*128]
  return T.MathUtils.lerp(T.MathUtils.lerp(v(i,j),v(i+1,j),fx),T.MathUtils.lerp(v(i,j+1),v(i+1,j+1),fx),fz)}
 const phase=r()*TAU
 for(let j=0;j<=rows;j++){const t=j/rows;for(let i=0;i<=n;i++){
  const a=TAU*(i%n)/n,rad=radius+t*59+6*Math.cos(4*a+phase),x=Math.cos(a)*rad,z=Math.sin(a)*rad
  const wx=x+11*noise(x*.023+19,z*.025),wz=z+10*noise(x*.033,z*.027+57)
  const broad=noise(wx*.033,wz*.034),buttress=1-Math.abs(2*noise(wx*.072,wz*.056)-1)
  const minor=1-Math.abs(2*noise(wx*.112+13,wz*.104+22)-1),grain=noise(wx*.31,wz*.27)
  const fac=Math.pow(Math.max(0,Math.sin(t*Math.PI)),.69)
  const height=5.7+25*broad**1.58+10.8*buttress**2.2+4.2*minor+2.3*grain+layer*2.8
  const y=-18.7+height*fac
  pts.push(x,y,z);uv.push(i/n,t);cols.push(fac,grain,t)
  if(i&&j){const k=j*(n+1)+i;ids.push(k-1,k,k-n-2,k,k-n-1,k-n-2)}
 }}
 const mat=new T.ShaderMaterial({uniforms:{uMood:{value:V(1,0,0)},layer:{value:layer}},vertexColors:true,side:T.DoubleSide,
 vertexShader:`varying vec3 vShade,vN,vPos;void main(){vShade=color;vN=normal;vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float layer;uniform vec3 uMood;varying vec3 vShade,vN,vPos;
 float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float rockNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+1.),f.x),f.y),f.z);}
 void main(){float f=clamp(dot(normalize(vN),normalize(vec3(-.68,.43,-.62)))*.54+.47,0.,1.);float l=layer/2.;
 vec3 shade=mix(vec3(.122,.155,.18),vec3(.263,.229,.234),l)*uMood.x+mix(vec3(.021,.045,.074),vec3(.061,.089,.134),l)*uMood.y+mix(vec3(.167,.259,.256),vec3(.307,.406,.365),l)*uMood.z;
 vec3 lit=mix(vec3(.48,.356,.289),vec3(.68,.399,.301),l)*uMood.x+vec3(.124,.170,.239)*uMood.y+mix(vec3(.43,.51,.443),vec3(.52,.61,.52),l)*uMood.z;
 vec3 c=mix(shade,lit,f*(.72+.13*vShade.y));float fissure=.55*rockNoise(vPos*vec3(1.34,.13,1.13))+.33*rockNoise(vPos*vec3(2.83,.29,2.42))+.12*rockNoise(vPos*1.5);
 c*=.75+.29*fissure+.12*vShade.y;c=mix(c,lit,.13+.2*(1.-smoothstep(-15.,3.,vPos.y)));gl_FragColor=vec4(c,1.);}`})
 const g=surface(pts,ids,uv,cols),mesh=new T.Mesh(g,mat);scene.add(mesh);mats.push(mat)
 }
 return (tint:T.Vector3)=>mats.forEach(m=>m.uniforms.uMood.value.copy(tint))
}
