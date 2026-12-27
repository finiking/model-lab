import * as T from 'three'
import {fjordMist} from './mist'
import {bedrockMaps} from './materials'
import {conifers} from './needles'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {clamp,mix,noise,fb,random,smooth,TAU,glNoise} from './math'
import type {AtmosUniforms} from './sky'
const peaks=[
  // x, z, summit, slopes along the two horizontal axes
  [-91,-46,35,.83,.80],[-56,-50,21,.87,.64],[-45,-70,31,.96,.83],[-28,-76,26,1.02,.78],
  [-15,-90,32,1.25,.96],[-3,-108,25,.87,.59],[13,-111,36,1.10,.78],[27,-94,23,.83,.65],
  [47,-75,32,1.15,.77],[70,-65,34,1.05,.71],[92,-35,33,.85,.81],[-70,-18,17,.65,.51],
  [-35,-23,10,.63,.62],[43,-22,12,.62,.57],[-72,-111,35,.93,.82],[65,-120,39,.89,.72],
  [-135,-173,58,1.13,.75],[-104,-154,49,1.28,.87],[-76,-165,62,1.37,.93],[-63,-160,51,1.13,.82],
  [-41,-182,48,1.05,.79],[-19,-170,42,1.19,.85],[0,-181,47,1.24,.87],[29,-174,49,1.28,.90],
  [62,-191,62,1.24,.88],[87,-173,53,1.35,.91],[111,-165,56,1.26,.78],[148,-198,68,1.18,.91]]
const fjord=(z:number)=>-2.0+4.3*Math.sin(z*.045+.6)+1.4*Math.sin(z*.107-.5)
export function height(x:number,z:number){
  const n=fb(x*.068+24,z*.068-13), n2=noise(x*.18+21,z*.18),w=fb(x*.037,z*.038)
  const width=10.3+2.45*Math.sin(z*.070+.4)+3.4*smooth(-79,11,z)
  const shore=Math.abs(x-fjord(z))-width+(w-.5)*7
  const ground=-2.15+Math.max(0,shore*.54)+Math.max(0,shore)*.11*Math.sin(z*.12)
  const shelf0=Math.min(6.6+5.8*(w-.35),ground)+(n-.48)*(2.4+smooth(-3,10,shore)*4.4)
  const shelf=shelf0+(fb(x*.31+8,z*.28)-.49)*1.45*smooth(-3,3,shore)
  const dx=(fb(x*.063+18,z*.054+24)-.5)*8.2, dz=(fb(x*.05-28,z*.06)-.5)*5.5
  const gullyWarp=noise(x*.065,z*.07)*2.2
  let m=-10
  for(const [px,pz,h,sx,sz] of peaks){
    const a=(x+dx-px)*sx,b=(z+dz-pz)*sz
    if(h-Math.max(Math.abs(a),Math.abs(b))+6.8<m)continue
    const dist=Math.sqrt(a*a+b*b)+.12*Math.abs(a*.6+b)
    const flank=Math.atan2(b,a)
    const gully=Math.abs(Math.sin(flank*6.3+px*.17+gullyWarp))
    const spur=(gully-.48)*Math.min(6.8,dist*.43)
    m=Math.max(m,h-dist+spur)
  }
  const ridge=1-Math.abs(fb(x*.17+z*.03,z*.092)*2-1)
  m+=(fb(x*.275+z*.05,z*.20)-.5)*3.0+(n-.46)*9.1+(n2-.5)*1.65+(ridge-.8)*3.2
  const fore=-3+8.6*Math.exp(-((x+15)**2/62+(z-16)**2/180))
  const rockDistance=Math.hypot((x-15.8)/8.8,(z+9.5)/12.2)+(n-.5)*.23
  const towerShelf=5.84-8.3*smooth(.42,1.03,rockDistance)+.25*Math.sin(z*.94+x*.56)
  return Math.max(shelf,m,fore+(n-.5)*2.3,towerShelf+(n-.5)*1.7)
}
function terrain(granite:ReturnType<typeof bedrockMaps>){
  const nx=534,nz=440,g=new T.PlaneGeometry(340,266,nx,nz);g.rotateX(-Math.PI/2);g.translate(0,0,-89)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)))
  g.computeVertexNormals()
  const normal=g.attributes.normal,col=new Float32Array(p.count*3),c=new T.Color(),stone1=new T.Color('#303c48'),stone2=new T.Color('#86756b'),moss=new T.Color('#615832'),snow=new T.Color('#dce4ea'),shore=new T.Color('#9e9a7c')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ny=normal.getY(i),n=fb(x*.42,z*.42)
    const strata=Math.sin(x*.9+z*.37+y*2.9+n*8)
    c.copy(stone1).lerp(stone2,clamp(.26+.53*n+.13*strata+.13*noise(x*.08+31,z*.08)))
    const turf=smooth(.55,.91,ny)*(1-smooth(9.,17.,y))*(.35+.62*fb(x*.18-22,z*.17))
    c.lerp(moss,turf).multiplyScalar(.62+1.02*fb(x*.28+17,z*.24))
    if(Math.hypot((x-15.8)/9,(z+9.5)/13)<1.1&&y<5.1)c.lerp(stone1,.38)
    c.lerp(shore,(1-smooth(.0,1.4,Math.abs(y-.12)))*ny*.57)
    const snowline=11.6+normal.getX(i)*3.3+fb(x*.085,z*.082)*7.1
    const deposit=smooth(-.8,1.35,y-snowline+(ny-.66)*17.+(n-.48)*6.)*smooth(.46,.82,ny+(n-.5)*.62)
    c.lerp(snow,deposit*.98).multiplyScalar(1.+deposit*.68).multiplyScalar((.76+.33*n)*(.69+.31*smooth(-.61,.49,-normal.getX(i)-normal.getZ(i)*.21)));c.toArray(col,i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(col,3))
  const uv=g.attributes.uv
  for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+p.getY(i)*.43)*.14,(p.getZ(i)+p.getY(i)*.51)*.14)
  const mat=new T.MeshStandardMaterial({...granite,vertexColors:true,roughness:.88,metalness:.015,normalScale:new T.Vector2(.74,.74)})
  mat.onBeforeCompile=(s)=>{
    s.vertexShader='varying vec3 vLand;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLand=position;')
    s.fragmentShader='varying vec3 vLand;\n'+glNoise+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 st=vec2(vLand.x+vLand.z*.29,vLand.z*.54+vLand.y*.85);
      float fine=vn(st*7.6), bed=vn(vec2(st.x*.76,st.y*4.9)+vn(st*.40)*1.6);
      float grain=vn(st*31.);float fracture=abs(vn(vec2(st.x*1.3,st.y*.34)+bed*.75)-.5);
      float stratum=.5+.5*sin(st.y*13.+st.x*2.+bed*8.);
      diffuseColor.rgb*=(.51+.49*bed+.26*fine+.19*grain)*(.69+.31*smoothstep(.012,.12,fracture))*(.88+.18*stratum);`)
  }
  const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;mesh.castShadow=true;return mesh
}
export const sites=[[15.7,-9,.82,0],[-17.3,-41,.52,.34],[21.2,-59,.43,-.30],[-34.5,-78,.34,.5]] as const
function forest(u:AtmosUniforms,granite:ReturnType<typeof bedrockMaps>){
  const out=new T.Group(),rng=random(9012),dummy=new T.Object3D(),color=new T.Color()

  const samples:number[][][]=[[],[]]
  for(let i=0;i<33000;i++){
    const x=mix(-83,87,rng()),z=mix(-101,34,rng()),h=height(x,z)
    if(h<.38||h>12+noise(x*.12,z*.12)*2 || Math.max(Math.abs(height(x+.45,z)-h),Math.abs(height(x,z+.45)-h))>.43)continue
    if(sites.some(([sx,sz,s])=>Math.hypot(x-sx,z-sz)<3.5*s))continue
    const cluster=fb(x*.19-38,z*.19)
    if(cluster<.33 ||rng()>cluster*1.55)continue
    samples[z>-49&&Math.abs(x)<40?0:1].push([x,h,z,(.54+rng()*1.62)*(1-.32*smooth(8.,15.,h))])
  }
  samples.forEach((arr,j)=>{
    const pine=conifers(9203+j,u),tree=new T.InstancedMesh(pine.geo,pine.mat,arr.length)
    arr.forEach(([x,h,z,s],i)=>{
      dummy.position.set(x,h-.12*s,z);dummy.scale.set(s*1.34,s*(1.12+rng()*.38),s*1.34);dummy.rotation.set(0,rng()*TAU,0);dummy.updateMatrix();tree.setMatrixAt(i,dummy.matrix)
      const slope=(height(x+.65,z)-height(x-.65,z))*.65+(height(x,z-.60)-height(x,z+.60))*.29
      const shade=.45+.64*smooth(-.54,.71,slope)+rng()*.28
      color.setRGB(shade*(.92+.12*rng()),shade,shade*(.89+.15*rng()));tree.setColorAt(i,color)
    });tree.receiveShadow=true;tree.castShadow=true;out.add(tree)
  })
  const stone=new T.IcosahedronGeometry(1,1),rp=stone.attributes.position
  for(let i=0;i<rp.count;i++){
    const x=rp.getX(i),y=rp.getY(i),z=rp.getZ(i),d=.87+.26*noise(x*3.7+z*2.1,y*3.3+z)
    rp.setXYZ(i,x*d,Math.max(-.65,y*d+.09*x),z*d)
  }
  stone.computeVertexNormals()
  const rocks=new T.InstancedMesh(stone,new T.MeshStandardMaterial({...granite,color:0x7c7974,roughness:.86,normalScale:new T.Vector2(.68,.68)}),1050)
  let count=0
  for(let i=0;i<4400&&count<rocks.count;i++){
    const x=rng()*100-50,z=rng()*107-73,h=height(x,z)
    if(h<-.45||h>8)continue
    const r=.08+Math.pow(rng(),3)*.67
    dummy.position.set(x,h-.27*r,z);dummy.scale.set(r*1.45,r*.65,r*.84);dummy.rotation.set(rng()*.5,rng()*TAU,rng()*.4);dummy.updateMatrix();rocks.setMatrixAt(count++,dummy.matrix)
  }
  rocks.count=count;rocks.castShadow=true;rocks.receiveShadow=true;out.add(rocks)
  return {out,trees:samples[0].length+samples[1].length}
}
function water(u:AtmosUniforms){
  const lake=new Reflector(new T.PlaneGeometry(212,166),{clipBias:.002,textureWidth:896,textureHeight:512,multisample:0,shader:{
    name:'Glacial meltwater',uniforms:{color:{value:new T.Color()},textureMatrix:{value:new T.Matrix4()},tDiffuse:{value:null},uTime:{value:0},uNight:{value:0},uEclipse:{value:0}},
    vertexShader:`uniform mat4 textureMatrix; varying vec4 pReflection; varying vec3 vWorld;void main(){pReflection=textureMatrix*vec4(position,1.);vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform float uTime,uNight,uEclipse;varying vec4 pReflection;varying vec3 vWorld;
      ${glNoise}
      void main(){vec2 p=vWorld.xz;float t=uTime*.5;
        float v=vn(p*vec2(1.,3.1)+t*.17),wv=sin(p.y*9.4+p.x*1.73+v*4.6+t*1.3);
        float r=sin(p.y*3.64-p.x*.87+v*4.1-t*.83);
        vec2 q=pReflection.xy/pReflection.w;
        float dist=length(cameraPosition-vWorld),atten=1./(1.+dist*.022);
        vec2 distortion=vec2(r*.0016+wv*.0007,wv*.0022+r*.0012+(v-.5)*.003)*atten;
        vec3 ref=texture2D(tDiffuse,clamp(q+distortion,.001,.999)).rgb;
        float fres=pow(1.-clamp(normalize(cameraPosition-vWorld).y,0.,1.),2.6);
        vec3 deep=mix(vec3(.005,.044,.060),vec3(.003,.012,.032),uNight+.46*uEclipse);
        vec3 c=mix(deep,ref*vec3(.60,.79,.87),.38+.55*fres);
        float glint=pow(max(0.,.5+.5*wv),13.)*pow(v,3.);
        c+=glint*vec3(.054,.106,.116)*(1.-uNight*.72);
        gl_FragColor=vec4(c,1.);}
    `
  }})
  lake.rotation.x=-Math.PI/2;lake.position.set(0,.14,-44);const m=lake.material as T.ShaderMaterial
  Object.assign(m.uniforms,u);return lake
}
export function makeValley(u:AtmosUniforms){
  const group=new T.Group(),granite=bedrockMaps(),f=forest(u,granite),lake=water(u);group.add(terrain(granite),f.out,lake,fjordMist(u))
  // Finish the oblique reflection before the main MSAA pass. The mirror and main color
  // buffer then have independent render/resolve lifetimes.
  const renderMirror=lake.onBeforeRender.bind(lake)
  lake.onBeforeRender=()=>{}
  return {group,trees:f.trees,reflect(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
    scene.updateMatrixWorld();camera.updateMatrixWorld()
    renderMirror(renderer,scene,camera,lake.geometry,lake.material as T.Material,null as unknown as T.Group)
  }}
}
