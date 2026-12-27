import * as T from 'three'
import {rng, tau, v} from './art'

// Each wing has an inner panel and a flexible outer fan. The primaries lag
// behind the beat, and a long gliding interval breaks up each flight cycle.
export function createCrows(scene:T.Scene){
  const rand=rng(8282)
  const verts:number[]=[],index:number[]=[]
  const vert=(x:number,y:number,z:number)=>{verts.push(x,y,z);return verts.length/3-1}
  for(const d of [-1,1]){
    let p=0
    for(const [i,[x,y,front,back]] of [
      [.012,.01,.24,-.14],[.21,.15,.26,-.12],[.49,.23,.23,-.17],
      [.74,.16,.08,-.19],[1,.05,-.17,-.18]
    ].entries()){
      const a=vert(d*x,y,front),b=vert(d*x,y,back)
      if(i)index.push(a,p,p+1,a,p+1,b)
      p=a
    }
    for(let j=0;j<5;j++){
      const a=vert(d*.43,.21,0),b=vert(d*(1-.075*j),.068+j*.018,-.19-.051*j),c=vert(d*(.82-.068*j),.13+j*.016,-.21-.058*j)
      index.push(a,b,c)
    }
    const a=vert(0,-.015,.58),b=vert(.13*d,-.075,.12),c=vert(0,.095,.29),e=vert(0,0,-.18)
    index.push(a,b,c,c,b,e,e,b,a)
    const f=vert(d*.19,-.07,-.51),g=vert(0,-.052,-.56)
    index.push(f,g,b,g,a,b)
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  shape.setIndex(index)
  const clock={value:0}
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{clock},vertexShader:`
    uniform float clock;
    varying float fringe;
    void main(){
      vec3 p=position;
      float outer=abs(p.x),phase=float(gl_InstanceID)*1.713;
      float glide=.5+.5*cos(clock*1.43+phase);
      p.y+=outer*mix(.59*sin(clock*6.4+phase-outer*1.5),.059,smoothstep(.08,.67,glide));
      p.x*=1.-.21*abs(p.y);
      fringe=smoothstep(.28,.9,outer);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    varying float fringe;
    void main(){
      gl_FragColor=vec4(mix(vec3(.012,.011,.016),vec3(.147,.048,.006),fringe),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const count=29,mesh=new T.InstancedMesh(shape,mat,count),obj=new T.Object3D()
  const birds=Array.from({length:count},(_,j)=>{
    const s=j<12?1:j<23?-1:1,r=rand()
    const offset=j<23?j%12:j-23
    const phi=(s>0?2.97:.35)+.18*r+offset*(s>0?-.042:.035)
    return {s,phi:phi+(j>22?.84:0),y:j<23?12.6+rand()*2.75+(s>0?2.68:0)+Math.abs(6-offset)*.3:6+rand()*1.84,
      r:j<23?21+rand()*6:12+rand()*4,scale:.19+.28*r*r+(j===4||j===13?.36:0),phase:rand()*tau}
  })
  mesh.frustumCulled=false
  scene.add(mesh)
  return (time:number)=>{
    birds.forEach(({s,phi,y,r,scale,phase},j)=>{
      const t=time-8,a=phi+s*t*(j<23?.038:.082)
      obj.position.copy(v(Math.cos(a)*r,y+Math.sin(time*.46+phase)*.64,Math.sin(a)*r))
      obj.rotation.set(.15*Math.cos(phase+time*.48),-a+(s<0?Math.PI:0),.21*Math.sin(phase+time*.54))
      obj.scale.setScalar(scale)
      obj.updateMatrix()
      mesh.setMatrixAt(j,obj.matrix)
    })
    mesh.instanceMatrix.needsUpdate=true
  }
}
