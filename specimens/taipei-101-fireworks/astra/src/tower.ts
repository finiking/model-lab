import * as T from 'three'
import {scene,Batch,mesh,u,texture,rng,block,quad,points,V,PI,TAU,onyx,bronze,gold,jade,glow,ivory,steel,red,metal} from './core'
export const tierBase=112, tierH=37.5
function curtain(floors:number){
 const maps=['glass','normal','rough','emit'].map((type)=>{
  const r=rng(783)
  return texture(768,32*floors,c=>{
   c.fillStyle=({glass:'#1d464f',normal:'#8080ff',rough:'#7a7a7a',emit:'#030c10'} as any)[type]
   c.fillRect(0,0,768,32*floors)
   for(let j=0;j<floors;j++){
    for(let i=0;i<48;i++){
     const x=i*16,y=j*32,reflect=r(),room=r(),light=r(),edge=Math.abs(i-23.5)>18
     if(type==='glass'){
      c.fillStyle=reflect>.37?'#22636c':'#19434e';c.fillRect(x+1,y+1,15,25)
      c.fillStyle='#589fa3';c.fillRect(x,y,1,32);c.fillRect(x,y,16,2)
     }else if(type==='rough'){c.fillStyle='#444444';c.fillRect(x+2,y+2,14,23)}
     else if(type==='emit'){
      c.fillStyle=edge?'#2a8981':'#0b454e';c.fillRect(x+1,y+2,14,23)
      if(room<.36){
       c.fillStyle=light>.54?'#ffe1a7':'#83e7ed';c.globalAlpha=.37+reflect*.62
       c.fillRect(x+2,y+3,13,light*11+7);c.fillRect(x+2,y+1,13,2);c.globalAlpha=1
      }
      c.fillStyle='#3ab5a7';c.fillRect(x,y,16,1)
     }else{
      c.fillStyle='#b880ef';c.fillRect(x,y,1,30);c.fillStyle='#8059fa';c.fillRect(x,y+25,16,2)
     }
    }
   }
  },type==='normal'||type==='rough')
 })
 return new T.MeshStandardMaterial({map:maps[0],normalMap:maps[1],roughnessMap:maps[2],roughness:.83,metalness:.34,emissiveMap:maps[3],emissive:0xffffff,emissiveIntensity:.66})
}
const face=(a:number,x:number,y:number,z:number)=>new V(x,y,z).applyAxisAngle(new V(0,1,0),a)
export function tower(){
 const b=new Batch(),wall=curtain(8),base=curtain(25),shine=glow(0x65efcf,.94),edge=glow(0xf0cd88,1.23),green=metal(0x4a9491)
 const map=texture(384,1280,()=>{})
 const ctx=(map.image as HTMLCanvasElement).getContext('2d')!
 const led=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:new T.Color(1.92,1.92,1.92)})
 const top=new T.Group();scene.add(top)
 const pulse:T.MeshBasicMaterial[]=[]
 block(b,0,0,0,112,112,69,base)
 block(b,0,0,0,24,134,132,curtain(5))
 for(let i=0;i<4;i++){
  const a=PI/2*i,f=(x:number,y:number,z:number)=>face(a,x,y,z)
  for(let j=-5;j<=5;j++){
   b.line(f(j*11,0,68),f(j*11,24,66.7),1.3,bronze)
   b.line(f(j*11,.3,69),f(j*11,23,67),.34,ivory)
   if(j!==5)for(let k=0;k<5;k++)b.line(f(j*11+k*2+1,1,67),f(j*11+k*2+1,16,66.3),.63,k===1?ivory:gold)
  }
  for(const j of [-1,1]){
   for(const k of [0,1,2]){
    const x=.99-k*.147
    b.line(f(56*j*x,0,56),f(34.6*j*x,111,35.2),k===0?2.1:1.15,steel,8)
    b.line(f(56*j*x,0,57.4),f(34.6*j*x,111,36),.55,k===1?jade:edge,6)
   }
  }
  for(const y of [24,26,52,54,99,103,109,112]){
   let w=y<27?67:57-y*.192
   b.line(f(-w,y,w),f(w,y,w),.68,y===24||y===109?gold:shine)
  }
  // Cast bronze coin and its square aperture
  for(let k=0;k<3;k++)b.add(new T.TorusGeometry([10.8,8.9,7.95][k],k===1?2:.68,8,48).translate(0,119,40.5).rotateY(a),k===1?bronze:gold)
  for(const j of [-1,1]){
   b.line(f(j*4,115,41),f(j*4,123,41),.74,edge)
   b.line(f(-4,119+j*4,41),f(4,119+j*4,41),.74,edge)
  }
 }
 for(let i=0;i<8;i++){
  const seg=i===7?new Batch():b
  const Y=tierBase+i*tierH,E=Y+tierH
  const rim=glow(0x88ffd9,1);pulse.push(rim)
  block(seg,0,0,Y,tierH-4.1,69,78,wall)
  block(seg,0,0,E-5,2,78.5,80,green)
  block(seg,0,0,E-3,1,80.3,80.7,shine)
  block(seg,0,0,E-2,2,80.6,69,glow(0x051013))
  for(let j=0;j<4;j++){
   const a=j*PI/2,f=(x:number,y:number,z:number)=>face(a,x,y,z)
   for(let k=-1;k<=1;k+=2){
    for(const s of [0,1,2]){
     const x=(34.4-s*3.4)*k,y=(39-s*3.8)*k
     seg.line(f(x,Y,34.9),f(y,E-4,39),s===0?1.48:.94,green)
     seg.line(f(x,Y,35.9),f(y,E-4,40.1),s===0?.56:.31,s===0?edge:rim)
    }
   }
   for(const y of [Y+1,E-6.1,E-2.1]){
    const z=y===Y+1?35.6:y===E-6.1?39.6:40.5
    seg.line(f(-z,y,z),f(z,y,z),.53,y===E-2.1?gold:rim)
   }
   // A flared cloud scroll curves up and back into each corner.
   let path=[f(36,E-10,36),f(40,E-4,40),f(43,E-2,43),f(44.7,E+1.6,44.7),f(42.6,E+3.6,42.6),f(41.3,E+1.4,41.3),f(42.2,E+.85,42.2)]
   seg.add(new T.TubeGeometry(new T.CatmullRomCurve3(path),17,1.12,6,false),gold)
   seg.line(f(34,E-9,36),f(43,E-.5,43),1.7,bronze)
   for(let k of [-1,1]) {
    seg.line(f(k*21,Y,35.3),f(k*23,E-5,39.6),.72,green)
    seg.line(f(k*20.7,Y,36.15),f(k*22.8,E-5,40.2),.29,shine)
   }
   if(j===0&&i>=1&&i<=6){
    const g=quad(f(-25,Y+.2,35.4),f(25,Y+.2,35.4),f(27,E-3.8,40.1),f(-27,E-3.8,40.1))
    let uv=g.attributes.uv;for(let l=0;l<4;l++)uv.setY(l,(uv.getY(l)+i-1)/6)
    seg.add(g,led)
   }
  }
  if(i===7)seg.finish(top)
 }
 block(b,0,0,412,6,66,65,wall)
 for(let j=0;j<4;j++){
  const f=(x:number,y:number,z:number)=>face(j*PI/2,x,y,z)
  b.line(f(-34,414,34),f(34,414,34),.64,edge)
  b.line(f(-34,418,34),f(34,418,34),.25,shine)
  for(let k=-16;k<17;k++)b.line(f(2*k,414,34),f(2*k,418,34),.16,green)
  b.line(f(32,413,32),f(32,431,32),.6,steel)
  b.line(f(32,430,32),f(32,431,32),.85,red)
 }
 for(let j=0;j<4;j++){
  const y=418+j*7.5,w=52-j*9
  block(b,0,0,y,7.6,w,w-1,green)
  block(b,0,0,y+.6,6.3,w+.5,w+.7,wall)
  for(let side of [-1,1]){
   b.box(w*.5*side,y+.3,0,.57,.55,w,jade)
   b.box(0,y+.3,w*.5*side,w,.55,.57,jade)
  }
  for(let k=0;k<4;k++)for(let i=-3;i<=3;i++){
   const a=PI/2*k
   b.line(face(a,w*i/7,y,w/2+.6),face(a,w*i/7,y+7.6,w/2+.6),.63,gold)
  }
 }
 for(let i=0;i<5;i++){
  const y=448+i*12,w=[9,6.1,4.4,2.4,1.2][i]
  b.line(new V(0,y,0),new V(0,y+12,0),w,i<2?steel:edge,12,w*.74)
  b.ring(0,y+1,0,w,.9,i===4?red:gold)
  for(let j=0;j<8;j++)b.line(face(j*PI/4,0,y,w),face(j*PI/4,0,y+12,w*.74),.38,jade)
 }
 b.line(new V(0,506,0),new V(0,508,0),1.75,red)
 b.finish()
 const beacon=points([0,508,0,0,497,0],[7,.025,.01,5,.04,.01],[28,11])
 let last=-1
 return (time:number,h:number,preset:number)=>{
  top.visible=preset!==3
  beacon.visible=Math.sin(time*4)>-.24
  for(let i=0;i<8;i++)pulse[i].color.set(h<.14?0xffac4b:0x64ffdf).multiplyScalar(h<.14?1+5*Math.exp(-Math.pow(i-8*(h/.14*3%1),2)):1+.45*Math.cos(i*.7-time*5))
  const step=Math.floor(h*600)
  if(step===last)return
  last=step
  const c=ctx
  c.clearRect(0,0,384,1280)
  c.fillStyle='rgba(1,12,21,.89)';c.fillRect(0,0,384,1280)
  for(let k=0;k<12;k++){
   c.beginPath();c.strokeStyle=k%2?'#862305':'#9a540b';c.lineWidth=2+k%3
   for(let x=0;x<390;x+=5)c.lineTo(x,640+615*Math.sin(h*30+k*.062+x*.006))
   c.stroke()
  }
  c.fillStyle='#ffbb46';c.textAlign='center';c.textBaseline='middle'
  c.shadowColor='#ff5b00';c.shadowBlur=12
  const write=(word:string,y:number,size:number)=>{
   c.font='bold '+size+'px Arial, "PingFang SC", sans-serif';c.fillText(word,192,y,347)
  }
  if(h<.14)write(String(3-Math.floor(h/.14*3)),640,585)
  else if(h>.625&&h<.76){['HAPPY','NEW','YEAR'].forEach((w,i)=>write(w,360+i*275,190))}
  else if(h>=.76&&h<.91){['台','北','101'].forEach((w,i)=>write(w,325+i*310,292))}
  else ['2','0','2','7'].forEach((n,i)=>write(n,320+i*213.33,253))
  c.shadowBlur=0;c.globalAlpha=.36;c.fillStyle='#070c0d'
  for(let j=0;j<1280;j+=7)c.fillRect(0,j,384,1)
  for(let j=0;j<384;j+=7)c.fillRect(j,0,1,1280)
  c.globalAlpha=1;map.needsUpdate=true
 }
}
