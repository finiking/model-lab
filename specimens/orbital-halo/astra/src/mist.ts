import * as T from 'three'
import {glNoise} from './math'
import type {AtmosUniforms} from './sky'
// Low banks of ice haze sit between successive ridges. Depth testing lets the
// nearer headlands interrupt them, including in the planar lake reflection.
export function fjordMist(u:AtmosUniforms){
  const banks=new T.Group()
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 q;varying vec3 wp;void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec2 q;varying vec3 wp;uniform float uTime,uNight,uEclipse;${glNoise}
    void main(){
      float flow=fbm(vec2(wp.x*.064+uTime*.012,wp.z*.08));
      float core=.34+.23*flow+.13*sin(q.x*12.+wp.z*.05);
      float t=(q.y-core)*4.0;
      float bank=exp(-t*t*3.)*smoothstep(.22,.79,fbm(vec2(wp.x*.087-uTime*.018,wp.y*.22+wp.z*.15)));
      float fade=smoothstep(0.,.16,q.x)*(1.-smoothstep(.82,1.,q.x));
      vec3 c=mix(vec3(.39,.50,.55),vec3(.55,.55,.46),q.x);
      c=mix(c,vec3(.068,.079,.13),uEclipse);c=mix(c,vec3(.023,.052,.084),uNight);
      gl_FragColor=vec4(c,bank*fade*.185);
    }`})
  for(const [x,y,z,w,h] of [[-12,6,-30,43,9],[10,6,-55,75,10],[2,9,-80,100,16],[-3,15,-118,134,20]]){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);mesh.position.set(x,y,z);banks.add(mesh)
  }
  return banks
}
