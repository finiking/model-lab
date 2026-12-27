import * as T from 'three'
import {scene,Batch,mesh,u,common,texture,rng,instances,boxMatrix,quad,points,V,PI,TAU,onyx,bronze,gold,jade,glow,ivory,steel,red} from './core'
function cityGlass(){
 const r=rng(114)
 const atlas=texture(1024,1024,c=>{
  c.fillStyle='#000000';c.fillRect(0,0,1024,1024)
  for(let i=0;i<128;i++){
   const dy=r(),floor=r()*.39
   for(let j=0;j<128;j++){
    const x=j*8,y=i*8
    if(r()<.34+floor){
     const cool=r()<dy*.56
     c.fillStyle=cool?['#d5f5ff','#8bc0ed','#809bd6'][Math.floor(r()*3)]:['#ffb563','#ffedbb','#fff8eb','#ffc686'][Math.floor(r()*4)]
     c.globalAlpha=.18+.82*r();c.fillRect(x+1,y+1,6,4+r()*2)
     c.globalAlpha*=.5;c.fillRect(x+1,y,6,1)
     if(r()<.4){c.fillStyle='black';c.fillRect(x+2+r()*3,y+2,1.5,4)}
    }
   }
  }
 })
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping
 return new T.ShaderMaterial({uniforms:{...u,win:{value:atlas}},side:T.DoubleSide,
 vertexShader:common+`varying vec3 w,n;varying vec2 tc;varying float seed;
 void main(){
 #ifdef USE_INSTANCING
 w=(instanceMatrix*vec4(position,1.)).xyz;
 n=normalize(mat3(instanceMatrix)*normal);
 vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 seed=hash(instanceMatrix[3].xz);
 tc=uv*vec2(abs(normal.x)>.5?s.z:s.x,s.y)*vec2(.46,.31);
 #else
 w=position;n=normal;tc=uv*vec2(.42,.27);seed=.73;
 #endif
 tc=tc*mix(.73,1.2,seed)+vec2(seed,fract(seed*68.))*128.;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
 fragmentShader:common+`uniform sampler2D win;varying vec3 w,n;varying vec2 tc;varying float seed;
 void main(){
 vec3 view=normalize(cameraPosition-w);
 float facing=.42+.54*abs(n.z)+.15*n.x;
 float az=fract(seed*36.131);
 float tower=smoothstep(40.,164.,w.y);
 vec3 base=mix(vec3(.004,.007,.014),vec3(.014,.025,.05),seed)*facing;
 vec3 c=base;
 if(abs(n.y)<.95){
 vec3 room=texture2D(win,tc*.0078125).rgb;
 float mask=hash(vec2(floor(tc.y),seed));
 float bright=(.08+2.62*step(.57,mask+seed*.22)*mask)*(.43+az*.69);
 vec3 tint=mix(vec3(1.,.66,.35),vec3(.49,.79,1.),smoothstep(.43,.84,seed));
 float mullion=smoothstep(.42,.5,abs(fract(tc.x)-.5));
 float row=smoothstep(.41,.5,abs(fract(tc.y)-.5));
 float side=hash(vec2(seed,floor(tc.x*.31)));
 c+=room*bright*tint*facing*(.67+side*.76);
 c*=1.-.27*max(mullion,row);
 c+=vec3(.047,.022,.009)*exp(-w.y*.046);
 c+=vec3(.006,.011,.017)*row;
 vec3 refl=reflect(-view,n);
 float stripe=smoothstep(.94,1.,cos(tc.x*.49))*step(.5,az);
 c+=vec3(.028,.052,.079)*tower*(stripe+.18+az*.34);
 float shine=exp(-max(.0,1.-dot(refl,normalize(vec3(0.,335.,0.)-w)))*6.);
 c+=vec3(.46,.118,.042)*shine*flash*exp(-length(w.xz)*.0025)*(.45+hash(floor(tc))*.6);
 if(atmos==1.)c+=vec3(.16,.038,.019)*max(0.,refl.y+.26)*facing;
 }else c=base*(1.+flash*.47);
 c*=.64+.36*smoothstep(0.,27.,w.y);
 gl_FragColor=vec4(haze(c,w),1.);}`})
}
export function city(){
 const r=rng(104), windows=cityGlass()
 const blocks:T.Matrix4[]=[],roofs:T.Matrix4[]=[],park:T.Matrix4[]=[],lamps:T.Matrix4[]=[]
 const neon=[gold,glow(0xff9350,2),glow(0x9bcfff,1.8),glow(0x4fd5fe,2),glow(0xff3852,2),glow(0xf9d9a4,1.9),glow(0x9c85f8,1.6)]
 const trims=neon.map(()=>[] as T.Matrix4[])
 const p:number[]=[],c:number[]=[],s:number[]=[],v:number[]=[],a:number[]=[],t:number[]=[]
 const dot=(x:number,y:number,z:number,col:number[],size:number)=>{p.push(x,y,z);c.push(...col);s.push(size)}
 const b=new Batch()
 const step=164
 const ground=mesh(new T.PlaneGeometry(15000,15000).rotateX(-PI/2),new T.ShaderMaterial({uniforms:u,
 vertexShader:`varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
 fragmentShader:common+`varying vec3 w;
 void main(){
 vec2 d=abs(mod(w.xz,164.)-82.);
 float road=min(d.x,d.y);
 float dash=step(.53,fract((d.x+d.y)*.12))*step(.93,fract(road*.32));
 vec3 c=vec3(.015,.016,.022);
 c+=vec3(.224,.072,.015)*exp(-road*.07);
 c+=vec3(.68,.32,.066)*(1.-smoothstep(.0,1.8,abs(road-10.)));
 if(road<10.) c+=vec3(.23,.15,.071)*dash;
 c*=.71+noise2(w.xz*1.3)*.6;
 gl_FragColor=vec4(haze(c,w),1.);}`}))
 ground.position.y=-.3
 function building(x:number,z:number,y:number,w:number,h:number,d:number,trim=false,idx=0){
  blocks.push(boxMatrix(x,y+h/2,z,w,h,d))
  if(trim){
   const rim=h>140?1.7:.9
   for(let side of [-1,1]){
    trims[idx].push(boxMatrix(x,y+h-.9,z+d*.5*side,w+.4,rim,.58))
    trims[idx].push(boxMatrix(x+w*.5*side,y+h-.9,z,.58,rim,d+.4))
   }
  }
  if(h>22&&Math.abs(x)+Math.abs(z)<3200){
   roofs.push(boxMatrix(x,y+h+1.35,z,w*.69,2.7,d*.7))
   roofs.push(boxMatrix(x-w*.16,y+h+4,z,w*.3,6,d*.27))
   if(h>67)dot(x-w*.19,y+h+7.4,z,[3,.018,.012],6)
  }
 }
 for(let j=-30;j<=30;j++)for(let i=-30;i<=30;i++){
  if(Math.abs(i)<3&&Math.abs(j)<2||i===0&&j===2)continue
  const x0=i*step,z0=j*step,dist=Math.hypot(x0,z0)
  const N=dist<1860?3:2
  const size=137/N,cluster=r()**3
  for(let k=0;k<N*N;k++){
   const x=x0+((k%N)-(N-1)/2)*size+r()*6-3,z=z0+(Math.floor(k/N)-(N-1)/2)*size+r()*6-3
   let h=10+r()**2*(45+85*cluster)
   if(dist<1600&&r()<.1)h+=44+r()*64
   if(dist>2000)h*=.71
   if(z>130&&z<1100&&Math.abs(x-z*.36)<200)h*=.37
   const w=size*(.55+r()*.4),d=size*(.54+r()*.38)
   building(x,z,0,w,h,d,r()<.19&&dist<2600,Math.floor(r()*7))
   if(h>104&&r()<.6)building(x,z,h,w*.8,r()*24+6,d*.8,true,Math.floor(r()*6))
   if(dist<2100&&r()<.19){
    const m=trims[Math.floor(r()*7)]
    m.push(boxMatrix(x+w/2,h*.75,z+d/2,1.1,h*.48,1.1))
   }
  }
 }
 // Xinyi superblocks. Set back the mall masses to preserve the Shifu sightline.
 for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
  if(i===0)continue
  let x=i*step,z=j*step
  building(x,z,0,125,23,119,true,5)
  if(i===2&&j===0)continue
  const h=i===-2&&j===-1?206:i===-2&&j===0?147:i===-1&&j===-1?167:j===1?66:104
  const w=j===1?53:63,ci=i===-2?3:i<0?2:i===2?1:0
  x+=j===1?24:0
  building(x,z,23,w,h-23,64,true,ci)
  building(x,z,h,w-10,12,51,true,ci)
  for(let k=-1;k<=1;k+=2){
   b.box(x+w*.5*k,h*.54,z+32,1.02,h*.92,1.02,neon[ci])
   b.box(x+w*.5*k,h*.54,z-32,1.02,h*.92,1.02,neon[ci])
  }
  for(let j=0;j<3;j++){
   const rw=w-8-j*2,rd=53-j*2
   for(let side of [-1,1]){
    b.box(x,h+13+j*1.6,z+rd*.5*side,rw,.47,.55,j===0?steel:neon[ci])
    b.box(x+rw*.5*side,h+13+j*1.6,z,.55,.47,rd,j===0?steel:neon[ci])
   }
   b.box(x+rw*.22,h+14,z-4,10,6,27,onyx)
   b.box(x-rw*.21,h+14,z-6,12,5,9,steel)
   b.box(x-rw*.21,h+14,z+7,12,5,9,steel)
  }
  for(let side of [-1,1]){
   for(let floor=2;floor*4<h-6;floor++){
    b.box(x+side*(w/2+.12),floor*4,z,.34,.39,64,steel)
    b.box(x,floor*4,z+side*32.12,w,.39,.34,steel)
   }
   for(let rib=-4;rib<=4;rib++){
    b.box(x+(w*.097*rib),h*.53,z+side*32.26,.65,h*.92,.66,Math.abs(rib)===4?bronze:steel)
    b.box(x+side*(w/2+.26),h*.53,z+rib*6.1,.66,h*.92,.65,steel)
   }
  }
  if(i===-2&&j===-1){
   for(let k=-3;k<=3;k++)b.box(x+k*7,h+10,z+26,1,24-Math.abs(k)*3,1,jade)
   building(x-67,z,0,42,163,58,true,3)
  }
 }
 building(0,-164,0,115,46,109,true,1)
 building(-28,-178,46,47,73,51,true,0)
 building(-44,317,0,65,42,78,true,0)
 // Nan Shan Plaza's folded glass lantern
 const ns=328
 const shape=[[-47,23,30],[2,23,46],[47,23,22],[47,23,-31],[0,23,-42],[-47,23,-32]]
 const top=[[-47,222,30],[3,270,27],[47,228,22],[47,233,-31],[0,269,-29],[-47,225,-32]]
 const vert=(arr:number[][],i:number)=>new V(arr[i][0]+ns,arr[i][1],arr[i][2])
 for(let i=0;i<6;i++){
  const j=(i+1)%6,q=vert(shape,i),l=vert(shape,j),d=vert(top,i),e=vert(top,j)
  const f=q.clone().lerp(d,i%2?.67:.85),g=l.clone().lerp(e,i%2?.85:.67)
  b.add(quad(q,l,g,f,48,160),windows)
  b.add(quad(f,g,e,d,48,67),windows)
  b.line(d,e,1,ivory);b.line(f,g,.6,jade);b.line(d,f,.75,jade);b.line(q,f,.52,neon[2])
  for(let k=1;k<9;k++){
   b.line(f.clone().lerp(g,k/9),d.clone().lerp(e,k/9),.34,neon[2])
  }
  if(i<2){b.line(q,e,.57,neon[2]);b.line(d,g,.76,ivory)}
  const apex=new V(ns,260,0)
  b.add(quad(e,d,apex,apex,40,30),windows)
 }
 function sign(text:string,x:number,y:number,z:number,width:number,col:string){
  const map=texture(768,144,ctx=>{
   ctx.fillStyle=col;ctx.textAlign='center';ctx.font="bold 96px 'Songti SC',serif";ctx.fillText(text,384,104,730)
  })
  const m=new T.MeshBasicMaterial({map,color:new T.Color(3,3,3),transparent:true,depthWrite:false})
  mesh(new T.PlaneGeometry(width,width*.1875),m).position.set(x,y,z)
 }
 sign('南山廣場',ns,173,44,51,'#fff4c0')
 sign('B R E E Z E',-164,98,33,53,'#ffdc9c')
 sign('C A T H A Y',-328,142,33,58,'#fcffff')
 sign('台 北  1 0 1',0,21,69,74,'#ffe2b8')
 for(let j=-28;j<28;j++){
  const n=j*step+82,close=Math.abs(n)<1600
  for(let side of [-1,1]){
   for(let g=-4750;g<4750;g+=close?17:29){
    if(Math.abs(g)<1600&&close){
     for(const [x,z] of [[n+side*12,g],[g,n+side*12]]){
      lamps.push(boxMatrix(x,3.7,z,.22,7.4,.22))
      trims[5].push(boxMatrix(x,7.4,z,1.43,.39,1.43))
      if(Math.abs(x)+Math.abs(z)<1400&&r()<.76)park.push(boxMatrix(x+1,.5+r()*3,z+1,3+r()*2,4+r()*3,3+r()*2))
     }
    }
    let y=7.5,bright=.7+r()
    dot(n+side*12,y,g,[3*bright,1.34*bright,.32],7)
    dot(g,y,n+side*12,[3*bright,1.34*bright,.32],7)
   }
   if(Math.abs(n)<3000){
    for(let k=0;k<350;k++){
     const x=r()*6000-3000,z=r()*6000-3000,b=n+side*(3+Math.floor(r()*2)*4)
     for(let p=0;p<4;p++){
      v.push(x-1.58*p*side,.9,b,b,.9,z-1.58*p*side)
      t.push(4.8*side,.99*side)
      for(let d=0;d<2;d++){
       let i=(p?.84:3.4)*(d?3.3:1)
       a.push(...(side>0?[1.8*i,1.65*i,1.21*i]:[2.4*i,.055*i,.012*i]))
      }
     }
    }
   }
  }
 }
 // Broad steps and illuminated trees along the plaza.
 for(let i=0;i<12;i++){
  const z=98+i*11
  for(let k of [-1,1]){
   const x=k*56;b.box(x,.55,z,8,1.1,9,onyx);b.box(x,1.2,z,8,.22,9,gold)
   b.box(x,4,z,.75,7,.75,bronze)
   
   for(let j=0;j<80;j++){
    const a=r()*TAU,rad=Math.sqrt(r())*5;dot(x+Math.sin(a)*rad,6+r()*5,z+Math.cos(a)*rad,[2.4,1.05,.26],.92)
   }
  }
 }
 const people:T.Matrix4[]=[]
 const fest=rng(212)
 const fabric=texture(192,512,ctx=>{
  const shade=ctx.createLinearGradient(0,0,184,490)
  shade.addColorStop(0,'#b42d17');shade.addColorStop(1,'#540913')
  ctx.fillStyle=shade;ctx.fillRect(0,0,192,512)
  ctx.lineWidth=2;ctx.strokeStyle='#eeba69';ctx.strokeRect(7,7,178,498)
  ctx.fillStyle='#ffd891';ctx.font="bold 85px Georgia";ctx.textAlign='center'
  ;[2,0,2,7].forEach((n,i)=>ctx.fillText(n+'',96,190+89*i))
  for(let i=0;i<24;i++){
   ctx.beginPath();ctx.moveTo(96+Math.cos(i*TAU/24)*15,76+Math.sin(i*TAU/24)*15)
   const l=i%2?41:54;ctx.lineTo(96+Math.cos(i*TAU/24)*l,76+Math.sin(i*TAU/24)*l);ctx.stroke()
  }
 })
 const banner=new T.MeshBasicMaterial({map:fabric,side:T.DoubleSide})
 for(let i=0;i<5;i++)for(let side of [-1,1]){
  const x=side*34,z=196-i*23
  b.line(new V(x,0,z),new V(x,14,z),.21,steel)
  b.line(new V(x,12.6,z),new V(x-2.87*side,12.6,z),.09,bronze)
  b.box(x,13.9,z,1.24,.24,1.24,bronze);b.box(x,14.53,z,.91,1.1,.91,ivory)
  b.box(x,15.15,z,1.24,.18,1.24,bronze)
  dot(x,14.43,z,[4.2,2.1,.47],7.2)
  const flag=mesh(new T.PlaneGeometry(2.26,6.26),banner)
  flag.position.set(x-1.58*side,9.4,z)
 }
 const leaves:T.Matrix4[]=[]
 for(let i=0;i<12;i++)for(let side of [-1,1]){
  for(let j=0;j<117;j++){
   const x=side*56,z=98+i*11,az=fest()*TAU,rad=1+fest()*4.8
   leaves.push(boxMatrix(x+Math.cos(az)*rad,6+fest()*4.4,z+Math.sin(az)*rad,.65+fest(),.7+fest(),.7+fest()))
  }
 }
 instances(leaves,glow(0x0f171b),new T.IcosahedronGeometry(1,0))
 for(let i=0;i<5400;i++){
  const x=(r()-.5)*99,z=103+125*r(),h=1.5+r()*.47
  if(Math.abs(x)<4)continue
  people.push(boxMatrix(x,h*.43,z,.5,h*.88,.42),boxMatrix(x,h*.93,z,.29,.33,.31))
  const raised=r()*.52,warm=r()<.87
  if(fest()<.71)dot(x+.19,h+raised,z,warm?[3.8,1.24,.18]:[.57,1.35,2.6],.45+fest()*.33)
  if(fest()<.3)people.push(boxMatrix(x+.21,h-.12,z,.13,.64,.13))
 }
 instances(people,glow(0x141523))
 instances(blocks,windows);instances(roofs,glow(0x182031))
 instances(park,glow(0x101b21),new T.IcosahedronGeometry(1,0))
 instances(lamps,steel);trims.forEach((arr,i)=>instances(arr,neon[i]))
 points(p,c,s);points(v,a,t,scene,true)
 b.finish()
 const lights:T.Mesh[]=[]
 for(let j=0;j<8;j++){
  let g=new T.CylinderGeometry(26,.6,620,14,1,true).translate(0,310,0)
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`varying vec2 t;void main(){vec4 v=modelViewMatrix*vec4(position,1.);t=vec2(abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz))),uv.y);gl_Position=projectionMatrix*v;}`,
   fragmentShader:`varying vec2 t; void main(){gl_FragColor=vec4(.36,.5,1.,.157*t.x*t.x*(1.-smoothstep(.0,.87,t.y)));}`})
  const l=mesh(g,m);l.position.set((j%2?1:-1)*(62+36*Math.floor(j/2)),4,118+Math.sin(j)*56);lights.push(l)
 }
 return (time:number,h:number)=>{
  lights.forEach((l,i)=>{
   const a=i*2.4+time*.5
   const swing=h<.14?1-h/.14:1
   l.quaternion.setFromUnitVectors(new V(0,1,0),new V(Math.cos(a)*290*swing,508,Math.sin(a*.7)*190*swing).sub(l.position).normalize())
  })
 }
}
