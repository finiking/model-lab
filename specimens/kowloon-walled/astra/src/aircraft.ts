import * as T from 'three'
import {recordAssembly,Parts,V,canvas,texture,poly,steel,painted,lamp,halo} from './kit'

function skin(){
  const {canvas:c,ctx:g}=canvas(2048,512)
  g.fillStyle='#e0ded0';g.fillRect(0,0,2048,512)
  g.fillStyle='#a7b4ae';g.fillRect(0,163,2048,186)
  for(const y of [106,369]){
    g.fillStyle='#af9558';g.fillRect(0,y,2048,37)
    g.fillStyle='#227561';g.fillRect(0,y+4,2048,29)
    g.fillStyle='#cadec8';g.fillRect(0,y+9,2048,3)
  }
  for(let i=0;i<59;i++){
    const x=186+i*25.9
    if([4,19,35,49].includes(i)){
      for(const y of [94,363]){g.strokeStyle='#808d81';g.lineWidth=1.5;g.strokeRect(x-2,y,14,48);g.fillStyle='#405651';g.fillRect(x+2,y+10,7,9)}
    }else{
      for(const y of [114,385]){g.fillStyle='#a4b6ae';g.fillRect(x-1,y-1,10,13);g.fillStyle='#223b3d';g.fillRect(x,y,8,10);g.fillStyle='#587276';g.fillRect(x+1,y+1,6,3)}
    }
    if(i<9)for(const y of [73,430]){g.fillStyle='#293f41';g.fillRect(x,y,7,8)}
  }
  for(let i=100;i<1900;i+=82){g.fillStyle='#6f7a6f38';g.fillRect(i,0,1,512)}
  for(const [y,flip] of [[89,false],[420,true]] as const){
    g.save();g.translate(flip?1340:630,y);g.scale(flip?-1:1,flip?-1:1)
    g.fillStyle='#2e594e';g.font='bold 31px Georgia';g.fillText('HARBOUR  PACIFIC',0,0)
    g.font='18px "Songti TC",serif';g.fillText('香港航空',328,0);g.restore()
  }
  return texture(c)
}
const ringSpecs=[
  [-11.4,.06,-.14],[-11.30,.33,-.12],[-11.03,.60,-.09],[-10.62,.86,-.04],[-10.02,1.025,0],[-9.12,1.10,0],[-7.5,1.12,0],
  [-5.7,1.12,0],[-3.8,1.12,0],[0,1.12,0],[3.9,1.105,.02],[6.3,1.02,.10],[7.9,.83,.23],[9.25,.59,.40],[10.47,.32,.59],[11.05,.085,.70]]
function fuselage(parent:T.Group){
  const vs:number[]=[],uv:number[]=[],idx:number[]=[],n=64
  for(let k=0;k<ringSpecs.length;k++) {
    const [x,r,cy]=ringSpecs[k]
    const bump=.38*Math.exp(-Math.pow((x+8.45)/2.65,4))
    for(let j=0;j<=n;j++){
      const a=j/n*Math.PI*2,co=Math.cos(a)
      vs.push(x,cy+r*co+bump*Math.max(0,co)**1.5,r*Math.sin(a))
      uv.push((x+11.4)/22.45,1-j/n)
    }
    if(k>0)for(let j=0;j<n;j++){const a=(k-1)*(n+1)+j,b=a+n+1;idx.push(a,a+1,b,a+1,b+1,b)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({map:skin(),roughness:.41,metalness:.12,emissive:'#bab9aa',emissiveMap:skin(),emissiveIntensity:.17,side:T.DoubleSide});const m=new T.Mesh(geo,mat);m.castShadow=true;parent.add(m)
  const windowMat=new T.MeshStandardMaterial({color:'#182e33',metalness:.4,roughness:.27,side:T.DoubleSide})
  for(const s of [-1,1]){
    const pt=(x:number,y:number,z:number):V=>[x,y,z*s]
    poly(parent,[pt(-10.68,.50,.53),pt(-10.20,.88,.44),pt(-9.94,.96,.62),pt(-10.46,.57,.72)],[[0,1,2,3]],windowMat)
    poly(parent,[pt(-10.40,.57,.74),pt(-9.85,.97,.65),pt(-9.36,.89,.85),pt(-9.65,.60,.98)],[[0,1,2,3]],windowMat)
    poly(parent,[pt(-9.54,.60,1.),pt(-9.26,.89,.88),pt(-8.84,.85,.96),pt(-8.95,.60,1.04)],[[0,1,2,3]],windowMat)
  }
}
function foil(parent:T.Group,points:V[],th:number,color:string){
  const pts=[...points,...points.map(([x,y,z]):V=>[x,y-th,z])],n=points.length
  const faces=[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>2*n-1-i)]
  for(let i=0;i<n;i++)faces.push([i,(i+1)%n,(i+1)%n+n,i+n])
  return poly(parent,pts,faces,new T.MeshStandardMaterial({color,metalness:.32,roughness:.47,side:T.DoubleSide}))
}
export const vapor:T.Mesh[]=[]
export const beacons:T.Sprite[]=[]
export const antiCollision:T.Sprite[]=[]
export const landingBeams:T.Mesh[]=[]
export function airplane(parent:T.Object3D){
  recordAssembly('wide-body aircraft')
  const p=new Parts('RWY 13 · four-engine wide-body',parent),g=p.group;fuselage(g)
  const tailMat=new T.MeshStandardMaterial({color:'#176251',metalness:.20,roughness:.58,side:T.DoubleSide})
  // Sculpted vertical stabiliser with two-sided gold-and-ivory chevrons.
  const fin:V[]=[[6.34,.94,.10],[9.18,4.29,.065],[10.21,4.36,.045],[9.62,.92,.09],[6.34,.94,-.10],[9.18,4.29,-.065],[10.21,4.36,-.045],[9.62,.92,-.09]]
  poly(g,fin,[[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3]],tailMat)
  for(const s of [-1,1]){
    for(const [level,tint] of [[0,'#e7ddbd'],[-.27,'#d6ac63']] as const)
      poly(g,[[7.66,2.01+level,.12*s],[8.92,2.46+level,.12*s],[9.94,3.62+level,.12*s],[9.71,3.02+level,.12*s],[8.87,2.16+level,.12*s]],[[0,1,2,3,4]],new T.MeshBasicMaterial({color:tint,side:T.DoubleSide}))
    foil(g,[[-3.63,.05,.77*s],[1.62,.19,7.87*s],[3.54,.52,11.04*s],[4.28,.55,11.0*s],[3.93,.15,7.64*s],[2.74,-.02,2.32*s],[3.48,-.08,.87*s]],.14,'#bdc5be')
    foil(g,[[6.89,.61,.56*s],[9.28,.96,4.07*s],[9.98,.99,4.10*s],[9.17,.58,.57*s]],.11,'#b8c3ba')
    const wingSkin=new T.MeshStandardMaterial({color:'#a6b5af',metalness:.26,roughness:.49,side:T.DoubleSide})
    const fair=(x:number,y:number,z:number):V=>[x,y+.025,z*s]
    poly(g,[fair(.08,.10,2.3),fair(1.84,.18,6.37),fair(2.85,.23,7.72),fair(2.13,.15,3.7)],[[0,1,2,3]],wingSkin)
    for(let j=0;j<4;j++){
      const z=2.75+j*1.34,le=-3.63+(z-.77)*.735,tail=2.76+(z-2.32)*.223,yy=.075+(z-2.75)*.024
      p.tube([le+.21,yy,z*s],[tail-.1,yy,z*s],.014,'#899990')
    }
    // Leading edge skins, aileron seams, fairings and nacelle pylons.
    p.tube([-3.53,.058,.97*s],[1.62,.205,7.87*s],.037,'#d9dbce')
    p.tube([1.62,.205,7.87*s],[3.55,.53,11.04*s],.028,'#d9dbce')
    p.tube([2.00,.11,2.42*s],[3.37,.26,7.56*s],.019,'#788a83')
    p.tube([3.37,.26,7.56*s],[4.02,.55,10.78*s],.015,'#7f8e88')
    for(const off of [3.1,4.45,5.62,6.92]){
      const px=.48+off*.37
      p.ball([px,-.105,off*s],[.77,.13,.114],'#8d9f97');p.tube([px-.08,.16,off*s],[px+.45,.16,off*s],.011,'#7d8c87')
    }
    for(const [x,sz,yy] of [[-2.26,3.67,-.79],[-.15,7.11,-.58]]){
      const z=sz*s,r=.49
      foil(g,[[x-.44,yy+.20,z],[x+.38,.14,z],[x+1.31,.14,z],[x+.62,yy+.19,z]],.07,'#8f9e99')
      p.ball([x,yy,z],[1.05,r,r],'#b5bcb3',steel)
      p.tube([x-.74,yy,z],[x+.28,yy,z],r,'#c1c5ba',steel)
      p.tube([x+.31,yy,z],[x+.99,yy,z],.33,'#6c7772',steel)
      p.tube([x-.845,yy,z],[x-.735,yy,z],r,'#d6d6c4',steel)
      p.tube([x-.86,yy,z],[x-.85,yy,z],r*.85,'#293b3d')
      p.ball([x-.874,yy,z],[.099,.105,.105],'#9ca69a',steel)
      for(let i=0;i<12;i++){const a=i*Math.PI/6;p.tube([x-.866,yy+Math.cos(a)*.11,z+Math.sin(a)*.11],[x-.864,yy+Math.cos(a+.34)*.37,z+Math.sin(a+.34)*.37],.014,'#73827b')}
    }
    const col=s>0?'#d75444':'#57c69a'
    p.ball([3.92,.53,11.02*s],[.13,.064,.103],col,lamp);beacons.push(halo(g,[3.92,.54,11.05*s],col,1.13,.55))
    p.ball([-.60,-.10,1.70*s],[.13,.125,.14],'#ffe1a3',lamp)
    halo(g,[-.70,-.12,1.70*s],'#ffd293',1.53,.64)
    const pos:number[]=[],indices:number[]=[],rings=8
    for(let i=0;i<=24;i++){
      const t=i/24,wx=3.97+t*7.7,wy=.54-.44*t+Math.sin(t*4)*.12,wz=s*(11.04+t*.27)
      for(let j=0;j<=rings;j++){
        const angle=j/rings*Math.PI*2,r=.017+.11*t
        pos.push(wx,wy+Math.cos(angle)*r,wz+Math.sin(angle)*r)
        if(i<24&&j<rings){const a=i*(rings+1)+j;indices.push(a,a+1,a+rings+1,a+1,a+rings+2,a+rings+1)}
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(indices)
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{strength:{value:.18}},vertexShader:`varying float u;void main(){u=clamp((position.x-3.97)/7.7,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying float u;uniform float strength;void main(){gl_FragColor=vec4(.63,.76,.76,strength*(1.-u)*(1.-u));}`})
    const m=new T.Mesh(geo,mat);g.add(m);vapor.push(m)
    // A tapered additive volume gives each landing lamp a humid forward throw.
    const beamMat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{intensity:{value:.06}},
      vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 q;uniform float intensity;void main(){float a=q.y*q.y*intensity;gl_FragColor=vec4(.96,.78,.51,a);}`
    })
    const beam=new T.Mesh(new T.ConeGeometry(.46,4.25,24,1,true),beamMat)
    beam.rotation.z=-Math.PI*.49;beam.position.set(-2.83,-.17,1.70*s);g.add(beam);landingBeams.push(beam)
  }
  for(const y of [-1.07,1.11]){
    p.ball([.2,y,0],[.08,.065,.08],'#bc5546',lamp)
    antiCollision.push(halo(g,[.2,y,0],'#ff6848',1.28,.41))
  }
  for(const [x,z] of [[-7.48,0],[.45,-.77],[.45,.77],[1.89,-.52],[1.89,.52]]){
    p.tube([x,-.62,z],[x-.10,-1.53,z],.072,'#9a9e92')
    for(const s of [-1,1])p.tube([x-.10,-1.55,z+s*.13-.084],[x-.10,-1.55,z+s*.13+.084],x<0?.194:.235,'#313a38')
  }
  p.finish();g.rotation.order='YXZ';return g
}
