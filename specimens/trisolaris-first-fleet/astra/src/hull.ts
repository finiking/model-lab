import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random} from './cosmos'

export function hullMaterials(renderer:T.WebGLRenderer) {
  const rng=random(1307), w=1024,h=512
  const maps=Array.from({length:4},()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})!})
  const [color,height,rough,emit]=maps
  for(const [i,base] of ['#676e76','#808080','#777777','#000000'].entries()){maps[i].fillStyle=base;maps[i].fillRect(0,0,w,h)}
  function polygon(ctx:CanvasRenderingContext2D,pts:number[][],fill:string){
    ctx.fillStyle=fill;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()
  }
  const grey=(n:number)=>'rgb('+n+','+n+','+n+')'
  let y=0
  while(y<h){
    const row=14+Math.floor(rng()*27)
    let x=-Math.floor(rng()*90)
    while(x<w){
      const span=40+Math.floor(rng()*160), notch=3+rng()*12
      const pts=[[x+1,y+1],[x+span-2,y+1],[x+span-2,y+row-notch*.4],[x+span-notch,y+row-1],[x+1,y+row-1]]
      const v=Math.floor(103+rng()*39),r=Math.floor(62+rng()*78)
      polygon(color,pts,'rgb('+v+','+(v+3)+','+(v+6)+')');polygon(height,pts,grey(141+Math.floor(rng()*14)));polygon(rough,pts,grey(r))
      if(rng()<.23){emit.strokeStyle='rgba(116,180,225,'+(.10+rng()*.22)+')';emit.lineWidth=.7;emit.beginPath();emit.moveTo(x+3,y+row-1);emit.lineTo(x+span*.33,y+row-1);emit.stroke()}
      if(rng()<.46){color.fillStyle='rgba(25,33,40,.27)';color.fillRect(x+5,y+3,span*.3,1);color.fillRect(x+8,y+5,span*.14,1)}
      x+=span
    }
    y+=row
  }
  for(let i=0;i<12000;i++){const x=rng()*w,y=rng()*h;color.fillStyle=rng()>.49?'rgba(221,234,244,.038)':'rgba(10,13,20,.048)';color.fillRect(x,y,1+rng()*40,.5)}
  const src=height.getImageData(0,0,w,h),norm=height.createImageData(w,h)
  const at=(x:number,y:number)=>src.data[4*(((y+h)%h)*w+(x+w)%w)]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=(y*w+x)*4,dx=(at(x+1,y)-at(x-1,y))*.012,dy=(at(x,y+1)-at(x,y-1))*.012,inverse=1/Math.hypot(dx,dy,1)
    norm.data.set([127.5-127.5*dx*inverse,127.5+127.5*dy*inverse,127.5+127.5*inverse,255],p)
  }
  height.putImageData(norm,0,0)
  const tex=maps.map((c,i)=>{const t=new T.CanvasTexture(c.canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();if(i===0||i===3)t.colorSpace=T.SRGBColorSpace;return t})
  const armor=new T.MeshStandardMaterial({color:0xa5b0c0,map:tex[0],metalness:.83,roughness:.80,roughnessMap:tex[2],normalMap:tex[1],normalScale:new T.Vector2(.23,.23),emissive:0x88c4fc,emissiveMap:tex[3],emissiveIntensity:.5,envMapIntensity:1.3})
  const dark=armor.clone();dark.color.setHex(0x566579);dark.roughness=.90
  const silver=armor.clone();silver.color.setHex(0xd1d9dd);silver.roughness=.67;silver.normalScale.set(.11,.11)
  const socket=new T.MeshStandardMaterial({color:0x1b2633,metalness:.82,roughness:.35})
  const conduit=new T.MeshStandardMaterial({color:0x83b6de,metalness:.42,roughness:.3,emissive:0x739cca,emissiveIntensity:1.2})
  const core=new T.MeshBasicMaterial({color:new T.Color(2.2,3.6,5.0)})
  return {armor,dark,silver,socket,conduit,core}
}

// Section stations specify x, centre height, lateral offset, half-width and half-depth.
type Station=[number,number,number,number,number]
export function blade(stations:Station[]) {
  const cross=[[-.65,.78],[.01,1],[.72,.76],[1,.12],[.88,-.37],[.40,-.84],[-.30,-.94],[-.89,-.55],[-1,.15]]
  const pos:number[]=[],uv:number[]=[]
  const point=(s:Station,j:number)=>new T.Vector3(s[0],s[1]+cross[j][1]*s[4],s[2]+cross[j][0]*s[3])
  function tri(a:T.Vector3,b:T.Vector3,c:T.Vector3,va:number,vb:number,vc:number){
    for(const [p,v] of [[a,va],[b,vb],[c,vc]] as [T.Vector3,number][]){pos.push(...p.toArray());uv.push(p.x/6.5,v*1.48)}
  }
  for(let i=0;i<stations.length-1;i++)for(let j=0;j<cross.length;j++){
    const k=(j+1)%cross.length,lo=j*.14,hi=(j+1)*.14
    const a=point(stations[i],j),b=point(stations[i+1],j),c=point(stations[i+1],k),d=point(stations[i],k)
    tri(a,c,b,lo,hi,lo);tri(a,d,c,lo,hi,hi)
  }
  for(const end of [0,stations.length-1]){
    const s=stations[end],a=new T.Vector3(s[0],s[1],s[2])
    for(let j=0;j<cross.length;j++){const b=point(s,j),c=point(s,(j+1)%cross.length)
      if(end===0)tri(a,c,b,0,1,.5);else tri(a,b,c,0,.5,1)
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
function box(x:number,y:number,z:number,sx:number,sy:number,sz:number){
  return new T.BoxGeometry(sx,sy,sz).toNonIndexed().translate(x,y,z)
}
function combine(parts:T.BufferGeometry[]){
  const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());return g
}

export function flagshipParts(){
  const armor:T.BufferGeometry[]=[],dark:T.BufferGeometry[]=[],silver:T.BufferGeometry[]=[],socket:T.BufferGeometry[]=[],conduit:T.BufferGeometry[]=[],core:T.BufferGeometry[]=[]
  // The hull is split into port and starboard monoliths surrounding a deeply buried spine.
  socket.push(blade([[-19,-.35,0,2.7,1.1],[-11,-.4,0,3.25,1.65],[6,-.24,0,2.0,1.25],[22,.05,0,.16,.16]]))
  dark.push(blade([[-16,-1.4,0,1.6,.65],[-8,-1.7,0,2.35,1.15],[3,-1.35,0,1.4,.78],[20,-.1,0,.11,.12]]))
  for(const sign of [-1,1]){
    const side=(s:Station[])=>blade(s.map(([x,y,z,w,h])=>[x,y,z*sign,w,h]))
    armor.push(side([[-19.4,.18,2.02,1.12,1.13],[-16,0,2.36,1.77,1.80],[-7,.15,2.51,2.02,2.10],[3,.18,1.93,1.57,1.62],[14,.24,1.08,.78,.84],[24.4,.28,.11,.10,.09]]))
    dark.push(side([[-18.4,-.66,3.0,.57,.4],[-12,-.66,4.04,1.08,.66],[1,-.42,3.22,.76,.49],[12,-.13,1.74,.29,.32],[19,.1,.67,.04,.06]]))
    silver.push(side([[-16.8,.10,3.74,.22,.29],[-10,.25,4.39,.61,.42],[-3,.35,4.10,.40,.30],[9.8,.22,2.52,.15,.18],[17.6,.24,1.06,.04,.03]]))
    armor.push(side([[-15.8,1.4,1.65,.49,.48],[-10,1.85,1.78,.83,.64],[-5,1.98,1.71,.69,.53],[4.3,1.65,1.15,.38,.32],[18.2,.55,.45,.06,.06]]))
    conduit.push(side([[-16.9,.37,3.57,.04,.05],[-10,.57,4.15,.06,.07],[-3,.53,3.98,.04,.05],[10,.25,2.15,.023,.035]]))
    conduit.push(side([[-15.5,1.58,.84,.054,.04],[-8,1.68,.76,.065,.05],[3.5,1.31,.45,.045,.04],[15,.58,.17,.012,.018]]))
    // A recessed lateral fault runs below three overlapping armoured shoulders.
    dark.push(side([[-18.7,-.24,3.0,.29,.36],[-14,-.15,4.34,.46,.44],[-7,-.15,4.58,.39,.42],[4,-.09,3.28,.24,.29],[17,.18,1.19,.055,.07]]))
    armor.push(side([[-18.8,.30,3.05,.34,.46],[-15,.41,4.03,.71,.61],[-10,.45,4.43,.48,.48],[-6,.30,4.53,.12,.18]]))
    silver.push(side([[-13,-.16,4.57,.08,.07],[-7,-.16,4.91,.065,.069],[3,-.065,3.58,.04,.043],[12,.08,2.02,.024,.025]]))
    conduit.push(side([[-13.1,-.13,4.632,.034,.039],[-7,-.13,4.955,.042,.042],[2.5,-.04,3.68,.025,.030]]))
    armor.push(side([[-10,.40,4.32,.22,.36],[-6,.54,4.46,.42,.40],[2,.48,3.67,.29,.30],[14,.21,1.72,.04,.09]]))
    dark.push(side([[-16,-.73,3.43,.46,.36],[-10,-.72,4.03,.60,.42],[-6,-.53,4.15,.33,.35],[8,-.23,2.47,.05,.13]]))
    // Closely spaced inset lamellae recede into the stern throat.
    for(let i=0;i<9;i++){
      const x=-19.1+i*.45
      dark.push(side([[x,-.23,2.7,.58,.46],[x+.18,-.20,2.81,.60,.46],[x+.30,-.18,2.88,.49,.41]]))
    }
    // Nested collars on the cold recessed drive face.
    for(let i=0;i<5;i++){const x=-18.75-i*.20, r=1.02-i*.065
      socket.push(box(x,.04,sign*2.08,.15,r*1.32,r*1.72))}
    core.push(box(-19.68,.08,sign*2.08,.075,.23,1.03))
    for(let i=0;i<16;i++){
      const x=-15+i*.76
      silver.push(box(x,.89+.11*Math.sin(i*.2),sign*.51,.22,.35,.37))
    }
  }
  dark.push(blade([[-19.0,0,0,.52,.8],[-12,1.1,0,.63,.72],[0,1.14,0,.43,.56],[18,.3,0,.09,.10]]))
  core.push(box(-19.12,.02,0,.09,.42,.40))
  return {armor:combine(armor),dark:combine(dark),silver:combine(silver),socket:combine(socket),conduit:combine(conduit),core:combine(core)}
}

function ringSector(radius:number,angle:number,arc:number,halfW:number,thickness:number){
  const p:number[]=[],uv:number[]=[]
  const bevel=.25*thickness
  const profile=[[-halfW+bevel,radius+thickness],[halfW-bevel,radius+thickness],[halfW,radius+thickness-bevel],[halfW,radius+.02],[halfW-bevel,radius],[-halfW+bevel,radius],[-halfW,radius+.02],[-halfW,radius+thickness-bevel]]
  function point(i:number,a:number){const [x,r]=profile[i];return [x,r*Math.cos(a),r*Math.sin(a)]}
  function tri(vertices:number[][]){for(const v of vertices){p.push(...v);uv.push(v[0]*.2+v[1]*.12,v[2]*.15)}}
  const n=Math.ceil(arc*24)
  for(let i=0;i<n;i++)for(let j=0;j<profile.length;j++){
    const a=angle+arc*i/n,b=angle+arc*(i+1)/n,k=(j+1)%profile.length
    const v=point(j,a),w=point(k,a),s=point(k,b),t=point(j,b)
    tri([v,s,w]);tri([v,t,s])
  }
  for(const a of [angle,angle+arc])for(let j=1;j<profile.length-1;j++){const v=[point(0,a),point(j,a),point(j+1,a)];tri(a===angle?v:v.reverse())}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
export function ringAssembly(m:ReturnType<typeof hullMaterials>,id:number){
  const g=new T.Group(),r=[5.04,5.54,5.16][id],pieces=id===1?13:10
  const housing:T.BufferGeometry[]=[], trims:T.BufferGeometry[]=[],lights:T.BufferGeometry[]=[]
  for(let i=0;i<pieces;i++){
    const start=i/pieces*2*Math.PI,arc=2*Math.PI/pieces
    housing.push(ringSector(r,start,arc*.979,id===1?.42:.25,.24))
    trims.push(ringSector(r+.235,start+.025,arc*.77,.098,.052))
    if(i%3!==1)lights.push(ringSector(r+.291,start+.038,arc*(i%3===0?.39:.12),.031,.016))
  }
  for(const [parts,mat] of [[housing,m.silver],[trims,m.dark],[lights,m.conduit]] as [T.BufferGeometry[],T.Material][]){
    const mesh=new T.Mesh(combine(parts),mat);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh)
  }
  g.position.x=[-7.65,-5.72,-3.84][id];g.rotation.z=[.09,.09,.09][id]
  return g
}

export function smallHull(cruiser:boolean){
  const length=cruiser?8.9:4.6,w=cruiser?.91:.37
  const pieces:T.BufferGeometry[]=[]
  for(const side of [-1,1]){
    const f=length, s=side*w
    pieces.push(blade([[-.49*f,0,.60*s,.40*w,.35*w],[-.31*f,.05*w,.76*s,.69*w,.72*w],[.05*f,.08*w,.56*s,.50*w,.51*w],[.49*f,.06*w,.03*s,.035*w,.035*w]]))
    if(!cruiser)pieces.push(blade([[-.56*f,-.14*w,1.23*s,.10*w,.62*w],[-.27*f,-.05*w,1.15*s,.27*w,.62*w],[.20*f,.03*w,.47*s,.06*w,.10*w]]))
  }
  return combine(pieces)
}
