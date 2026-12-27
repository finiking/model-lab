import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import { titaniumMaps } from './materials'
import {height,sites} from './valley'
import type {AtmosUniforms} from './sky'
import {TAU} from './math'
function plate(outline:number[][],depth:number,bevel:number){
  const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:1,steps:1})
  g.translate(0,0,-depth/2)
  const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.19,uv.getY(i)*.14)
  return g
}
function tier(y:number,rx:number,rz:number,h:number,top=.94){
  const g=new T.CylinderGeometry(top,1,h,8,1,false,Math.PI/8);g.scale(rx,1,rz);g.translate(0,y+h/2,0);return g.toNonIndexed()
}
function ringSegment(rad:number,a:number,b:number,thick:number,height:number){
  const s=new T.Shape(),n=6
  for(let i=0;i<=n;i++){const t=a+(b-a)*i/n,x=Math.cos(t)*rad,y=Math.sin(t)*rad;i?s.lineTo(x,y):s.moveTo(x,y)}
  for(let i=n;i>=0;i--){const t=a+(b-a)*i/n;s.lineTo(Math.cos(t)*(rad-thick),Math.sin(t)*(rad-thick))}
  s.closePath();const g=new T.ExtrudeGeometry(s,{depth:height,bevelEnabled:true,bevelThickness:.024,bevelSize:.024,bevelSegments:1,steps:1});g.rotateX(-Math.PI/2);return g
}
export function makeSpires(u:AtmosUniforms){
  const maps=titaniumMaps()
  const silver=new T.MeshStandardMaterial({...maps,color:0xecf0ef,emissive:0x8eceed,emissiveIntensity:.5,metalness:.62,roughness:.77,normalScale:new T.Vector2(.48,.48)})
  const armor=silver.clone();armor.color.set(0x74828a);armor.metalness=.70
  const black=silver.clone();black.color.set(0x35434b);black.metalness=.58
  const gold=new T.MeshStandardMaterial({color:0xc9aa75,roughness:.39,metalness:.63})
  const plasma=new T.MeshBasicMaterial({color:new T.Color(.44,1.8,3.45)})
  const bins=new Map<T.Material,T.BufferGeometry[]>()
  function put(m:T.Material,g:T.BufferGeometry,x=0,y=0,z=0){g.translate(x,y,z);if(!bins.has(m))bins.set(m,[]);bins.get(m)!.push(g)}
  put(black,tier(-.85,4.1,3.25,1.20));put(armor,tier(.32,3.6,2.93,.38));put(silver,tier(.71,3.22,2.6,.16))
  put(black,plate([[-1.9,.76],[1.8,.76],[1.43,4.8],[.86,6.7],[.63,15.4],[.18,17.7],[-.35,15.3],[-.58,6.9],[-1.23,4.7]],1.51,.17))
  // Tapered prongs leave a clear slit of sky above the resonant chamber.
  put(silver,plate([[-2.73,.9],[-1.13,.9],[-.66,4.4],[-.64,12.1],[-1.14,14.2],[-1.10,17.9],[-.78,21.45],[-1.97,20.14],[-2.45,16.95],[-2.30,13.42],[-1.75,11.32],[-1.92,5.48]],1.7,.13),0,0,-.01)
  put(silver,plate([[.97,.92],[2.70,.92],[1.95,5.64],[1.77,11.2],[2.40,14.6],[2.31,20.0],[1.19,23.15],[1.30,18.9],[.88,16.74],[1.18,14.58],[.68,12.16],[.72,4.42]],1.63,.14),0,0,-.24)
  put(armor,plate([[-2.67,1.2],[-1.62,1.2],[-1.06,5.2],[-1.02,11.52],[-1.46,12.82],[-1.5,6.47]],.24,.07),0,0,1.03)
  put(armor,plate([[1.43,1.28],[2.52,1.28],[1.76,6.48],[1.59,12.9],[1.12,11.6],[1.15,5.36]],.24,.07),0,0,.83)
  for(const side of [-1,1]){
    const blade=plate([[0,1.0],[.98,1.0],[.91,2.2],[.29,4.85],[.20,7.7],[-.10,5.76]],1.14,.08)
    blade.scale(side,1,1);put(armor,blade,side*2.07,0,.21)
    const s=side
    put(gold,plate([[s*.64,4.05],[s*.72,4.20],[s*.66,11.79],[s*.57,12.03]],.045,.008),0,0,.89)
    put(plasma,plate([[s*.47,5.1],[s*.52,5.18],[s*.48,12.8],[s*.42,13.45]],.038,.006),0,0,.904)
    for(let i=0;i<7;i++)put(black,plate([[0,0],[.46,0],[.42,.056],[0,.056]],.026,0),s<0?-1.99:1.58,15.4+i*.19,s<0?.99:.73)
  }
  put(plasma,plate([[-.12,4.46],[.12,4.78],[.095,15.98],[0,17.62],[-.10,15.89]],.07,.014),0,0,.95)
  const fixed=new T.Group()
  for(const [m,arr] of bins){const mesh=new T.Mesh(mergeGeometries(arr),m);mesh.castShadow=true;mesh.receiveShadow=true;fixed.add(mesh)}
  const collar=new T.Group()
  for(let k=0;k<3;k++){
    const a=k*TAU/3+.09,b=a+1.67
    collar.add(new T.Mesh(ringSegment(3.1,a,b,.36,.28),silver))
    const light=new T.Mesh(ringSegment(3.105,a+.08,b-.10,.04,.033),plasma);light.position.y=.064;collar.add(light)
    const edge=new T.Mesh(ringSegment(2.65,a+.27,b-.05,.14,.12),gold);edge.position.y=.55;collar.add(edge)
  }
  const group=new T.Group(),collars:T.Group[]=[]
  const beamMat=new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;uniform float uTime,uNight,uEclipse;void main(){float x=abs(q.x-.5)*2.;float f=exp(-x*x*9.)*.13+exp(-x*32.)*.43+exp(-x*160.)*.72;
      float fade=pow(clamp(1.-q.y,0.,1.),2.4)*smoothstep(0.,.011,q.y);float pulse=.87+.10*sin(uTime*2.-q.y*10.)+.03*sin(uTime*4.);
      gl_FragColor=vec4(mix(vec3(.09,.46,1.7),vec3(.76,1.41,2.05),exp(-x*31.)),f*fade*pulse*(.64+.64*uNight+1.49*uEclipse));}`})
  const beams:T.Mesh[]=[]
  for(const [x,z,s,rot] of sites){
    const root=new T.Group();root.position.set(x,height(x,z)-.34*s,z);root.rotation.y=rot-.31;root.scale.setScalar(s)
    root.add(fixed.clone());const c=collar.clone();c.position.y=14.3;root.add(c);collars.push(c)
    const beam=new T.Mesh(new T.PlaneGeometry(2.8,79).translate(0,39.5,0),beamMat)
    beam.position.set(x,root.position.y+16.55*s,z);beam.scale.set(s,s,1);beam.renderOrder=2;group.add(root,beam);beams.push(beam)
  }
  return {group,update(t:number,cam:T.Camera){collars.forEach((c,i)=>c.rotation.y=t*(.056+i*.003)+i);beams.forEach(b=>b.rotation.y=Math.atan2(cam.position.x-b.position.x,cam.position.z-b.position.z))}}
}
