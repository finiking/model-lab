import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {TAU,V,random} from './craft'
const mansionNames=Array.from('角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸')
function inscription(){
 const c=document.createElement('canvas');c.width=4096;c.height=128;const ctx=c.getContext('2d')!
 const patina=ctx.createLinearGradient(0,0,0,128);patina.addColorStop(0,'#ad803f');patina.addColorStop(.19,'#543d23');patina.addColorStop(.54,'#715333');patina.addColorStop(.86,'#422c1e');patina.addColorStop(1,'#b18346');ctx.fillStyle=patina;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#ffd18a';ctx.fillRect(0,6,c.width,3);ctx.fillRect(0,119,c.width,3)
 for(let i=0;i<28;i++){const step=c.width/28,x=(i+.5)*step
  ctx.strokeStyle='#ecbb65';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-19,64);ctx.lineTo(x,34);ctx.lineTo(x+19,64);ctx.lineTo(x,94);ctx.closePath();ctx.stroke()
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffe1a0';ctx.font='29px "Songti SC",serif';ctx.fillText(mansionNames[i],x,66)
  for(let j=0;j<12;j++){const xx=(i+j/12)*step;ctx.fillStyle=j%3===0?'#e9b85d':'#a98452';const h=j%3===0?20:9;ctx.fillRect(xx,8,1.9,h);ctx.fillRect(xx,120-h,1.9,h)}
  const stars=Array.from({length:5},(_,j)=>[(i+.68+j*.105)*step,52+15*Math.sin(j*3.1+i*1.1)])
  ctx.strokeStyle='#ae8852';ctx.lineWidth=1.6;ctx.beginPath();stars.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke()
  for(const [a,b] of stars){ctx.beginPath();ctx.arc(a,b,2.6,0,TAU);ctx.fillStyle='#ffe3a6';ctx.fill()}
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=8;return t
}
function bandGeometry(radius:number,width:number,thickness:number){
 const ps:number[]=[],uv:number[]=[],idx:number[]=[],n=320
 for(let s=0;s<4;s++){
 const edges=[[[-1,1],[1,1]],[[1,1],[1,-1]],[[1,-1],[-1,-1]],[[-1,-1],[-1,1]]][s]
 for(let i=0;i<=n;i++){const a=TAU*i/n
  for(let j=0;j<2;j++){const [rr,zz]=edges[j],r=radius+rr*width/2;ps.push(Math.cos(a)*r,Math.sin(a)*r,zz*thickness/2);uv.push(i/n,j)}
  const k=s*2*(n+1)+i*2;if(i<n)idx.push(k,k+2,k+1,k+2,k+3,k+1)
 }}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g
}
export const ringCenter=V(0,12,-1)
export const ringRadii=[38.4,41.8,45.2]
export function armillary(scene:T.Scene){
 const glyph=inscription(),groups:T.Group[]=[],bases:T.Quaternion[]=[],spin:T.Group[]=[],sparkles:T.Group[]=[]
 const bronze=new T.MeshStandardMaterial({color:0xbb8336,metalness:.72,roughness:.35})
 const edge=new T.MeshStandardMaterial({color:0xffce71,metalness:.56,roughness:.33,emissive:0xe8922e,emissiveIntensity:.12})
 const pulse={value:0},clock={value:0},ink=new T.MeshStandardMaterial({map:glyph,emissiveMap:glyph,emissive:0xffba5f,emissiveIntensity:.78,metalness:.43,roughness:.43,side:T.DoubleSide})
 ink.onBeforeCompile=s=>{s.uniforms.uPulse=pulse;s.uniforms.uClock=clock;s.fragmentShader='uniform float uPulse,uClock;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance *= 1.0+uPulse*(1.5+3.5*pow(.5+.5*cos(vEmissiveMapUv.x*25.1327-uClock*2.3),3.));')}
 const orbMat=new T.MeshStandardMaterial({color:0xffcf71,emissive:0xffa12b,emissiveIntensity:2.1,metalness:.3,roughness:.32})
 const poses=[[.11,-.16,-.19],[-.44,.79,.54],[.98,-.32,-.46]]
 for(let j=0;j<3;j++){
  const g=new T.Group(),rot=new T.Group(),orbs=new T.Group(),r=ringRadii[j],width=[.88,.66,.57][j];g.position.copy(ringCenter);g.rotation.set(...poses[j] as [number,number,number]);bases.push(g.quaternion.clone());g.add(rot,orbs);groups.push(g);spin.push(rot);sparkles.push(orbs);scene.add(g)
  rot.add(new T.Mesh(bandGeometry(r,width,.28),ink))
  for(const side of [-1,1]){const ring=new T.Mesh(new T.TorusGeometry(r+side*width*.53,.083,7,280),edge);rot.add(ring)}
  const mounts=new T.InstancedMesh(new T.OctahedronGeometry(1),bronze,28),stars=new T.InstancedMesh(new T.SphereGeometry(1,8,6),orbMat,28),d=new T.Object3D()
  for(let k=0;k<28;k++){const a=(k+.5)/28*TAU;d.position.set(Math.cos(a)*r,Math.sin(a)*r,0);d.rotation.z=a;d.scale.set(width*.88,.21,.27);d.updateMatrix();mounts.setMatrixAt(k,d.matrix);d.position.set(Math.cos(a)*(r+width*.70),Math.sin(a)*(r+width*.70),0);d.scale.setScalar(.083);d.updateMatrix();stars.setMatrixAt(k,d.matrix)}
  rot.add(mounts,stars)
  for(let k=0;k<3;k++){const a=k*TAU/3+j*.56,o=new T.Mesh(new T.SphereGeometry(.41-j*.045,16,10),orbMat);o.position.set(Math.cos(a)*r,Math.sin(a)*r,.22);orbs.add(o)
   const bezel=new T.Mesh(new T.TorusGeometry(.58-j*.055,.045,6,32),edge);bezel.position.copy(o.position);orbs.add(bezel)}
 }
 const align=new T.Quaternion().setFromEuler(new T.Euler(0,0,0)),wobble=new T.Quaternion()
 return {groups,update(t:number,a:number,night:number){clock.value=t;pulse.value=a;ink.emissiveIntensity=.76+.94*night
  for(let j=0;j<3;j++){wobble.setFromAxisAngle(V(0,1,0),.105*Math.sin(t*.043+j));groups[j].quaternion.copy(bases[j]).premultiply(wobble).slerp(align,a);spin[j].rotation.z=t*[.029,-.024,.019][j]+j*.65;sparkles[j].rotation.z=t*[-.062,.047,-.036][j]}}
 }
}
function craneGeometry(){
 const shapes:T.BufferGeometry[]=[]
 function piece(g:T.BufferGeometry,color:number,wing=0){if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');const n=g.attributes.position.count,c=new T.Color(color),cs=[],ws=[];for(let i=0;i<n;i++){cs.push(c.r,c.g,c.b);ws.push(wing)}g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setAttribute('wing',new T.Float32BufferAttribute(ws,1));shapes.push(g)}
 function oval(x:number,y:number,z:number,w:number,h:number,d:number,col:number){piece(new T.SphereGeometry(1,12,8).scale(w,h,d).translate(x,y,z),col)}
 function stick(a:T.Vector3,b:T.Vector3,r1:number,r2:number,col:number){const d=b.clone().sub(a),g=new T.CylinderGeometry(r2,r1,d.length(),8);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));const c=a.clone().lerp(b,.5);g.translate(c.x,c.y,c.z);piece(g,col)}
 oval(0,0,0,.23,.25,.68,0xd2d0c5)
 const neck=[V(0,.02,-.44),V(0,.10,-.75),V(0,.32,-.97),V(0,.35,-1.19),V(0,.31,-1.42)]
 for(let i=1;i<neck.length;i++)stick(neck[i-1],neck[i],.132-i*.012,.122-i*.010,i===3?0x424343:0xd9d8cc)
 oval(0,.31,-1.46,.117,.12,.21,0xe1ddd0);oval(0,.398,-1.46,.08,.052,.11,0xc73825);stick(V(0,.30,-1.55),V(0,.25,-1.99),.069,.008,0x9d704a)
 for(const side of [-1,1]){stick(V(.095*side,-.1,.28),V(.12*side,-.14,1.13),.036,.017,0x664b43)
  const verts=[[.1,.09,-.31],[.64,.25,-.40],[1.16,.31,-.27],[1.65,.22,-.16],[2.08,.07,.18],[1.71,.13,.16],[1.92,.09,.38],[1.52,.16,.30],[1.60,.14,.50],[1.22,.20,.35],[1.15,.19,.57],[.76,.11,.46],[.43,.05,.60],[.11,.02,.4]]
  const ps:number[]=[],cs:number[]=[],ws:number[]=[],idx:number[]=[]
  for(const [x,y,z] of [[.82,.29,.06],...verts]){ps.push(x*side,y,z);const col=new T.Color(x>1.47?0x323536:x>1.20?0xbcbeb5:0xdad9ce);cs.push(col.r,col.g,col.b);ws.push(side)}
  for(let i=0;i<verts.length;i++)idx.push(0,1+i,1+(i+1)%verts.length)
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setAttribute('wing',new T.Float32BufferAttribute(ws,1));g.setIndex(idx);g.computeVertexNormals();g=g.toNonIndexed();shapes.push(g)
 }
 return mergeGeometries(shapes)
}
export function procession(scene:T.Scene){
 const r=random(238371),time={value:0},light={value:0},surge={value:0}
 const feather=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,side:T.DoubleSide,emissive:0xc3bc9e,emissiveIntensity:.12})
 feather.onBeforeCompile=s=>{s.uniforms.flapTime=time;s.vertexShader='uniform float flapTime;attribute float wing;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 if(abs(wing)>.5){float span=abs(position.x);float phase=flapTime*2.7+float(gl_InstanceID)*2.34;
 float angle=.27*sin(phase)+.14+.19*sin(phase-.85)*smoothstep(.7,1.9,span);transformed.x=wing*span*cos(angle);transformed.y+=span*sin(angle);}`)}
 const birds=new T.InstancedMesh(craneGeometry(),feather,26);birds.frustumCulled=false;scene.add(birds)
 const lanternGeo=new T.LatheGeometry([[0,-.48],[.22,-.47],[.24,-.40],[.33,-.24],[.32,.24],[.26,.42],[.24,.46],[0,.46]].map(([a,b])=>new T.Vector2(a,b)),8)
 const count=1024,seeds=new Float32Array(count*4),bases=new Float32Array(count*3)
 const sources=[[0,11.5,9.8],[13.4,10.4,3.8],[-13.4,10.4,4],[-24.4,4.5,14.7],[25.1,4.5,14.7],[-28.7,7.2,-7.7],[28.7,7.2,-7.7],[-4.5,3.8,35],[4.5,3.8,35]]
 for(let i=0;i<count;i++){
  const spread=i>275,src=sources[i%sources.length],a=r()*TAU,radius=48+r()*79
  bases.set(spread?[Math.cos(a)*radius,-8+r()*9,Math.sin(a)*radius]:[src[0]+(r()-.5)*5,src[1],src[2]+(r()-.5)*3.5],3*i)
  seeds.set([r(),r(),r(),(spread?.115:.25)+r()*(spread?.25:.47)],4*i)
 }
 lanternGeo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));lanternGeo.setAttribute('source',new T.InstancedBufferAttribute(bases,3))
 const lanternMat=new T.ShaderMaterial({uniforms:{clock:time,night:light,lift:surge},vertexShader:`attribute vec4 seed;attribute vec3 source;uniform float clock,lift;varying vec2 vUv;varying float vHue;void main(){vUv=uv;vHue=seed.z;
 float t=fract(seed.x+clock*(.0040+.003*seed.y)+lift*(.003+.001*seed.y));float ang=seed.z*6.283+clock*.035+t*2.6;float sz=seed.w*smoothstep(0.,.045,t)*(1.-smoothstep(.89,1.,t));
 vec3 p=position*sz;vec3 off=vec3(sin(ang)*(.6+5.6*t)+t*t*8.,t*(25.+16.*seed.y),cos(ang)*(.5+4.5*t));gl_Position=projectionMatrix*modelViewMatrix*vec4(source+off+p,1.);}`,
 fragmentShader:`varying vec2 vUv;varying float vHue;uniform float night;void main(){float wick=exp(-abs(vUv.y-.29)*4.7);
 vec3 color=mix(vec3(.65,.089,.014),vec3(1.8,.66,.10),wick)*(.8+.44*vHue);float ribs=smoothstep(.02,.16,abs(fract(vUv.x*8.+.5)-.5));
 color*=.73+.27*ribs;if(vUv.y<.095||vUv.y>.91)color*=.37;gl_FragColor=vec4(color*(.84+.62*night),1.);}`,side:T.DoubleSide})
 const lanterns=new T.InstancedMesh(lanternGeo,lanternMat,count);lanterns.frustumCulled=false;scene.add(lanterns)
 const dummy=new T.Object3D(),up=V(0,1,0)
 return {count,birds:birds.count,update(t:number,night:number,lift:number){time.value=t;light.value=night;surge.value=lift;feather.emissiveIntensity=.04+.13*night
  for(let i=0;i<birds.count;i++){const flock=Math.floor(i/7),slot=i%7,angle=t*(.045+flock*.005)+flock*1.76+slot*.049
   const rr=21.5+flock*3.9+(slot-3)*.91,x=Math.sin(angle)*rr,z=-2+Math.cos(angle)*rr*.84
   const rawY=17.6+flock*2.45+Math.sin(angle*2+.7)*2.3+Math.abs(slot-3)*.28
   const underTower=1-T.MathUtils.smoothstep(Math.hypot(Math.abs(x)-26,z+11),4.6,10)
   const nearEaves=1-T.MathUtils.smoothstep(Math.hypot(x-17.6,z-17.2),3.4,8.6)
   const yy=rawY+Math.max(0,28.2-rawY)*underTower+Math.max(0,37.5-rawY)*nearEaves
   dummy.position.set(Math.sin(angle)*rr,yy,-2+Math.cos(angle)*rr*.84);dummy.up.copy(up);dummy.rotation.set(.03*Math.cos(angle*2),angle-Math.PI/2,.12+.10*Math.sin(angle+i*.4),'YXZ');dummy.scale.setScalar(.53+(i%3)*.077);dummy.updateMatrix();birds.setMatrixAt(i,dummy.matrix)
  }birds.instanceMatrix.needsUpdate=true}}
}
