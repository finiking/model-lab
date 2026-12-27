import * as T from 'three'
import {rng,noise,clamp} from './terrain-math'

// Preintegrate droplets along the view and sunlight directions. A bank carries optical
// thickness and sunlight transmittance, so the same volume relights at dusk and at night.
function condensate(seed:number){
  const nx=118,ny=64,nz=33,random=rng(seed),density=new Float32Array(nx*ny*nz)
  const lobes:{x:number,y:number,z:number,r:number}[]=[]
  for(let j=0;j<10;j++){
    const x=(j-4.5)*.246,y=-.10+.24*Math.sin(j*.72+seed)+random()*.13,r=.26+random()*.2
    lobes.push({x,y,z:(random()-.5)*.23,r})
    for(let k=0;k<4;k++)lobes.push({x:x+(random()-.5)*r*1.8,y:y+(random()-.15)*r*.83,z:(random()-.5)*r*1.7,r:r*(.35+random()*.37)})
  }
  const idx=(x:number,y:number,z:number)=>x+nx*(y+ny*z)
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=(i/(nx-1)-.5)*3.7,y=(j/(ny-1)-.5)*1.93,z=(k/(nz-1)-.5)*1.24
    let shape=-1
    for(const b of lobes){
      const dx=x-b.x,dy=y-b.y,dz=z-b.z
      if(Math.abs(dx)>b.r+.16||Math.abs(dy)>b.r+.14||Math.abs(dz)>b.r+.15)continue
      shape=Math.max(shape,b.r-Math.sqrt(dx*dx+dy*dy+dz*dz))
    }
    if(shape<-.14)continue
    const n=(noise(x*6+z*4+seed,y*6-z*2)-.5)*.21+(noise(x*15-z*9,y*15+z*7+seed)-.5)*.09+(noise(x*34+z*17,y*32-z*16)-.5)*.04
    density[idx(i,j,k)]=clamp((shape+n)*6.2)*clamp((y+.53)*6)
  }
  const pixels=new Uint8Array(nx*ny*4)
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    let light=0,trans=1
    for(let k=nz-1;k>=0;k--){
      const d=density[idx(i,j,k)];if(d<.001)continue
      let optical=0
      for(let s=1;s<=11;s++){
        const x=i+s*2,y=j+s*2,z=k+Math.floor(s*.8)
        if(x>=nx||y>=ny||z>=nz)break
        optical+=density[idx(x,y,z)]*.46
      }
      const absorbed=1-Math.exp(-d*.45)
      light+=trans*absorbed*(.10+.90*Math.exp(-optical));trans*=1-absorbed
      if(trans<.012)break
    }
    const alpha=1-trans,n=(i+nx*j)*4
    pixels[n]=255*clamp(light/Math.max(.001,alpha));pixels[n+1]=255*clamp((j/ny-.13)*1.3);pixels[n+3]=alpha*255
  }
  const t=new T.DataTexture(pixels,nx,ny);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
export function buildCloudbanks(scene:T.Scene,u:{uTime:{value:number},uCrest:{value:T.Color},uTrough:{value:T.Color},uHorizon:{value:T.Color},uDark:{value:number}}){
  const geo=new T.PlaneGeometry(1,1),random=rng(15)
  const mats=[18,55,78].map(seed=>new T.ShaderMaterial({uniforms:{...u,bank:{value:condensate(seed)}},transparent:true,depthWrite:false,
    vertexShader:`uniform float uTime;varying vec2 vUv;varying float vDepth;void main(){vUv=uv;vec3 center=modelMatrix[3].xyz;center.x+=sin(uTime*.016+center.z)*2.3;vec4 mv=viewMatrix*vec4(center,1.);mv.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec2 vUv;varying float vDepth;uniform sampler2D bank;uniform vec3 uCrest,uTrough,uHorizon;uniform float uDark;void main(){vec4 m=texture2D(bank,vUv);float light=clamp(.12+.78*m.r+.08*m.g,0.,1.);vec3 c=mix(uTrough*.95,uCrest*1.06,light);c=mix(uHorizon,c,exp(-vDepth*.0018));gl_FragColor=vec4(c,m.a*(.87-.14*uDark));}`}))
  // The upper banks live behind the outer archipelago. Lower banks wrap its roots.
  const banks=[[-215,16,-310,200,82],[-96,8,-328,151,61],[56,6,-365,189,65],[203,25,-300,190,82],
    [-138,-21,-100,85,33],[-57,-28,-76,67,29],[64,-23,-103,82,37],[139,-21,-81,96,33],
    [-29,-34,1,54,21],[43,-33,12,39,20],[115,-29,2,48,19],[-143,-25,30,73,26],[190,-24,62,74,37]]
  banks.forEach(([x,y,z,w,h],i)=>{const m=new T.Mesh(geo,mats[i%3]);m.position.set(x,y,z);m.scale.set(w,h,1);m.renderOrder=1;m.frustumCulled=false;scene.add(m)})
  for(let j=0;j<24;j++){
    const m=new T.Mesh(geo,mats[j%3]),w=45+random()*69;m.position.set((random()-.5)*730,-34+random()*7,-100-random()*300);m.scale.set(w,w*.31,1);m.renderOrder=1;m.frustumCulled=false;scene.add(m)
  }
}
