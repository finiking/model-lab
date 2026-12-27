import * as T from 'three'
import {V,TAU} from './craft'
export function ritualLight(scene:T.Scene){
 const uniforms={strength:{value:0},clock:{value:0}}
 const ps:number[]=[],coords:number[]=[],idx:number[]=[]
 for(let k=0;k<20;k++){
  const a=TAU*k/20+.094*Math.sin(k*2.81),rr=28+9*Math.sin(k*1.92),width=2.5+1.8*(.5+.5*Math.sin(k*3.9))
  const radial=V(Math.cos(a),0,Math.sin(a)),tangent=V(-radial.z,0,radial.x)
  const apex=V(-2,46,-5).addScaledVector(radial,3.3),foot=V(0,-8,-1).addScaledVector(radial,rr)
  for(const [t,u] of [[0,-1],[0,1],[1,-1],[1,1]]){const p=apex.clone().lerp(foot,t).addScaledVector(tangent,u*width*(.1+.9*t));ps.push(...p.toArray());coords.push((u+1)*.5,t,k)}
  const i=k*4;idx.push(i,i+1,i+2,i+2,i+1,i+3)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('rayUV',new T.Float32BufferAttribute(coords,3));g.setIndex(idx)
 const shader=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
 vertexShader:'attribute vec3 rayUV;varying vec3 vRay;void main(){vRay=rayUV;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float strength,clock;varying vec3 vRay;void main(){float soft=pow(max(0.,1.-abs(vRay.x*2.-1.)),2.4);float fade=smoothstep(.02,.20,vRay.y)*(1.-smoothstep(.62,1.,vRay.y));float shimmer=.77+.23*sin(vRay.z*2.2+vRay.y*6.-clock*.8);gl_FragColor=vec4(vec3(1.5,.83,.27),soft*fade*strength*shimmer*.12);}`})
 const rays=new T.Mesh(g,shader);rays.renderOrder=4;scene.add(rays)
 return (t:number,s:number)=>{rays.visible=s>.002;uniforms.strength.value=s;uniforms.clock.value=t}
}
