import * as T from 'three'
import { Batch, V, Surface, canvasTexture, mix, noise, random, std, snowLevel, catchesSnow } from './model'
import { beamXs, cliffZ, deckY, frontZ, socketY } from './geology'

const rng = random(55926)
const grain = canvasTexture(512,192,ctx=>{
  const pixels=ctx.createImageData(512,192)
  for(let y=0;y<192;y++)for(let x=0;x<512;x++){
    const wobble=3.4*noise(x*.013,y*.022)+1.25*Math.sin(x*.009+y*.014)
    const curl=12*Math.exp(-((x-183)**2/2200+(y-95)**2/83))
    const g=y+wobble+curl
    const value=194+23*noise(x*.012,g*.42)+13*noise(x*.052,g*1.8)+7*noise(x*.15,y*.4)-16*smoothGrain(Math.sin(g*.95))+(rng()-.5)*6
    const i=(y*512+x)*4;pixels.data[i]=value*1.024;pixels.data[i+1]=value*.956;pixels.data[i+2]=value*.861;pixels.data[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
})
function smoothGrain(v:number){return Math.max(0,(v-.49)/.51)}
grain.wrapS=grain.wrapT=T.RepeatWrapping
const timber = std(0xffffff,{map:grain,bumpMap:grain,bumpScale:.018,roughness:.72})
const endgrain=canvasTexture(128,128,c=>{
  const pixels=c.createImageData(128,128)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const r=Math.hypot((x-37)*.95,y-75)+noise(x*.10,y*.12)*2.8
    const v=135+24*noise(x*.018,y*.026)+17*Math.sin(r*.82)+rng()*10
    const at=(y*128+x)*4;pixels.data[at]=v*1.04;pixels.data[at+1]=v*.78;pixels.data[at+2]=v*.56;pixels.data[at+3]=255
  }
  c.putImageData(pixels,0,0);c.strokeStyle='rgba(50,37,29,.70)';c.lineWidth=1.2
  c.beginPath();c.moveTo(6,0);c.lineTo(17,26);c.lineTo(19,29);c.lineTo(26,53);c.stroke()
})
const sawnEnd=std(0xffffff,{map:endgrain,bumpMap:endgrain,bumpScale:.016})
const frieze=canvasTexture(512,64,c=>{
  c.fillStyle='#34514a';c.fillRect(0,0,512,64)
  c.strokeStyle='#baa16c';c.lineWidth=2
  c.strokeRect(3,4,506,56);c.strokeRect(8,9,496,46)
  for(let i=0;i<8;i++){
    const x=32+i*64
    c.beginPath();c.moveTo(x-24,32);c.bezierCurveTo(x-9,7,x+10,14,x+10,25);c.bezierCurveTo(x+10,36,x-3,34,x-4,28)
    c.moveTo(x+24,32);c.bezierCurveTo(x+9,57,x-10,50,x-10,39);c.bezierCurveTo(x-10,29,x+3,30,x+4,36);c.stroke()
    c.fillStyle='#ae7848';c.beginPath();c.moveTo(x,20);c.lineTo(x+8,32);c.lineTo(x,44);c.lineTo(x-8,32);c.closePath();c.fill()
  }
})
const paintedBeam=std(0xffffff,{map:frieze,roughness:.67})
const pigment = std(0xffffff)
const metal = std(0xc8a269,{metalness:.42,roughness:.46})
const pottery = catchesSnow(std(0xffffff,{roughness:.54,metalness:.16}))

const lanternTime={value:0}, nightGlow={value:.22}
const RED=0x874434, SHADE=0x4d3029, GOLD=0xd5ad68, TEAL=0x31605c, WOOD=0x835a39
const lightWindow=canvasTexture(96,128,c=>{
  const gradient=c.createLinearGradient(0,0,0,128)
  gradient.addColorStop(0,'#905431');gradient.addColorStop(.46,'#f5bc78');gradient.addColorStop(1,'#dfa15a')
  c.fillStyle=gradient;c.fillRect(0,0,96,128)
  for(let j=0;j<128;j+=2){c.fillStyle='rgba(93,51,21,.09)';c.fillRect(0,j,96,1)}
  for(let j=0;j<96;j+=3){c.fillStyle='rgba(255,246,203,.10)';c.fillRect(j,0,1,128)}
})
const windowMat=std(0xffdeb1,{map:lightWindow,emissive:0xffa647,emissiveMap:lightWindow,emissiveIntensity:.23})
const tileTube=new T.CylinderGeometry(.91,1.05,1,9,1,false)
const tileCap=new T.CylinderGeometry(1,1,1,10,1)
const axis=V(0,1,0)
function lanternGeometry(){
  const s=new Surface(), sides=16
  const profile:[number,number,number][]=[
    [0,.012,0x3f3324],[-.26,.015,0x3f3324],[-.27,.090,0xad843c],[-.31,.107,0xbd9350],
    [-.34,.116,0x6f4226],[-.37,.166,0x9c4828],[-.43,.194,0xe36229],[-.49,.203,0xf47934],
    [-.55,.203,0xf07830],[-.62,.19,0xe16626],[-.68,.15,0xad4622],[-.70,.108,0x945828],
    [-.73,.10,0xb89351],[-.75,.055,0x80481e],[-.80,.023,0xcba252],[-.835,.035,0xc65832],[-.98,.028,0xac4227]
  ]
  for(let k=0;k<profile.length-1;k++)for(let i=0;i<sides;i++){
    const p=(r:number,n:number)=>{const a=n/sides*Math.PI*2;return V(Math.cos(a)*profile[r][1],profile[r][0],Math.sin(a)*profile[r][1])}
    const col=new T.Color(profile[k][2]).multiplyScalar(i%2===0?.79:1)
    s.quad(p(k,i),p(k,i+1),p(k+1,i+1),p(k+1,i),col)
  }
  return s.geometry()
}
const lanternGeo=lanternGeometry()
const lanternMat=std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.78})
lanternMat.onBeforeCompile=s=>{
  s.uniforms.lanternTime=lanternTime;s.uniforms.nightGlow=nightGlow
  s.vertexShader='uniform float lanternTime; varying float lampHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    lampHeight=position.y;
    float tilt=.038*sin(lanternTime*1.1+instanceMatrix[3].x*.6);
    transformed.x += position.y*tilt;
  `)
  s.fragmentShader='varying float lampHeight; uniform float nightGlow;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*nightGlow*smoothstep(-.72,-.61,lampHeight)*(1.-smoothstep(-.43,-.34,lampHeight));
  `)
}

function rail(batch:Batch,a:T.Vector3,b:T.Vector3,height=.69){
  const span=b.clone().sub(a),length=span.length(),along=span.clone().normalize()
  const count=Math.max(1,Math.round(length/.85)),vert=V(0,1,0)
  const point=(u:number,y:number)=>a.clone().addScaledVector(span,u).addScaledVector(vert,y)
  for(let j=0;j<=count;j++){
    const bot=point(j/count,0),top=point(j/count,height+.09)
    batch.link(bot,top,.075,.075,pigment,RED)
    batch.ball(top.x,top.y+.015,top.z,.052,.055,.052,pigment,0xaa7e45)
  }
  for(const h of [.12,height-.17,height]) batch.link(point(0,h),point(1,h),h===height?.085:.055,h===height?.085:.055,timber,RED)
  for(let i=0;i<count;i++) {
    const mid=point((i+.5)/count,height*.50),w=length/count*.24
    const left=mid.clone().addScaledVector(along,-w),right=mid.clone().addScaledVector(along,w)
    const hi=mid.clone().addScaledVector(vert,.151),lo=mid.clone().addScaledVector(vert,-.151)
    batch.link(left,hi,.038,.038,pigment,RED);batch.link(hi,right,.038,.038,pigment,RED)
    batch.link(right,lo,.038,.038,pigment,RED);batch.link(lo,left,.038,.038,pigment,RED)
  }
}

function brackets(b:Batch,x:number,y:number,z:number,side:number){
  for(let i=0;i<3;i++){
    const cy=y+.12*i
    b.box(x,cy,z+side*.095*i,.24+.28*i,.12,.23+.09*i,timber,i%2?0x8a553b:TEAL)
    for(const sign of [-1,1]) b.box(x+sign*(.13+.12*i),cy+.065,z+side*.13*i,.115,.095,.22,timber,0xa47c49)
  }
  b.box(x,y+.25,z+side*.29,.145,.19,.59,timber,TEAL)
}
function plaque(b:Batch,label:string,x:number,y:number,z:number,width:number){
  const tex=canvasTexture(384,112,c=>{
    c.fillStyle='#263f39';c.fillRect(0,0,384,112)
    c.strokeStyle='#bb9a64';c.lineWidth=4;c.strokeRect(4,4,376,104);c.lineWidth=1;c.strokeRect(11,11,362,90)
    c.textAlign='center';c.textBaseline='middle';c.font='bold 79px "Songti SC", serif';c.fillStyle='#f0cf87';c.fillText(label,192,56)
  })
  const p=new T.Mesh(new T.PlaneGeometry(width,width*112/384),std(0xffffff,{map:tex,roughness:.8,emissive:0x1d140b}))
  p.position.set(x,y,z);b.group.add(p)
}

export function createTemple(scene:T.Object3D){
  const structure=new T.Group(),roofRig=new T.Group(),beamRig=new T.Group(),props=new T.Group()
  scene.add(structure,roofRig,beamRig,props)
  const beams=new Batch(beamRig),posts=new Batch(props)
  const tiers=Array.from({length:3},()=>({body:new Batch(structure),roof:new Batch(roofRig),tiles:new Surface(),soffit:new Surface()}))
  let b=tiers[0].body,roofs=tiers[0].roof,roofSurface=tiers[0].tiles,underSurface=tiers[0].soffit
  const lamps:{pos:T.Vector3,parent:T.Group}[]=[]
  const lamp=(dst:Batch,x:number,y:number,z:number,scale=1)=>{
    dst.put(lanternGeo,lanternMat,V(x,y,z),V(scale,scale,scale))
    lamps.push({pos:V(x,y-.5*scale,z),parent:dst.group})
  }
  for(let i=0;i<beamXs.length;i++){
    const x=beamXs[i],y=socketY(x),back=cliffZ(x,y)-1.12,front=frontZ(x)+.20
    beams.box(x,y,(back+front)/2,.34,.31,front-back,timber,[0x66402b,0x76513b,0x6c452f][i%3])
    beams.box(x,y,front+.003,.336,.306,.006,sawnEnd)
    // A tapered timber key spreads the buried end against the walls of the pocket.
    beams.box(x,y+.165,back+.31,.235,.055,.61,timber,0x715337)
    if(i%2===0 || i===7){
      const z=frontZ(x)-.65,y0=.68+.22*(.5+.5*Math.sin(x*.63))
      posts.rod(V(x-.19,y0,z-.13),V(x,y-.12,z),.089+(i%4)*.009,timber,i%3?0x64452d:0x86522f)
      posts.box(x,y-.17,z,.29,.16,.32,timber,SHADE)
      posts.rod(V(x-.186,y0+.09,z-.12),V(x-.18,y0+.17,z-.12),.126,metal)
    }
  }
  // Longitudinal stringers, independent planks and scaffold of the cliff gallery.
  for(let i=0;i<135;i++){
    const x=-14.75+i*.22, y=deckY(x),z=frontZ(x),back=x < -3.1 || x > 3.1 ? -.75 : z-1.30
    b.box(x,y-.077,(back+z)/2,.212,.154,z-back,timber,[0x9c6d48,0xac7e56,0x97704d,0xb0835a][i%4])
  }
  const walk=(x:number)=>V(x,deckY(x),frontZ(x))
  for(let j=0;j<32;j++){
    const a=walk(-14.8+j*.93),c=walk(-14.8+(j+1)*.93)
    rail(b,a,c)
    for(const dz of [-.02,-1.20]){
      const o=V(0,-.23,dz); b.link(a.clone().add(o),c.clone().add(o),.16,.15,timber,0x543623)
    }
    if(a.x>-3.9 && a.x<3.4) {
      rail(b,a.clone().add(V(0,0,-1.28)),c.clone().add(V(0,0,-1.28)),.66)
      if(j%3===0)lamp(b,a.x,a.y+.49,a.z+.12,.66)
    }
  }
  for(const x of [-14.76,14.85])rail(b,walk(x),V(x,deckY(x),-.40))

  function roof(cx:number,y:number,cz:number,w:number,d:number,rise:number,main:boolean){
    const half=w/2,depth=d/2, ridge=half-Math.min(depth*.73,half*.55)
    const corner=main?.64:.40
    function point(side:number,s:number,t:number) {
      let x:number,z:number
      if(side<2){ x=mix(half,ridge,main?Math.min(1,t*1.8):t)*s;z=depth*(1-t)*(side===0?1:-1) }
      else {x=mix(half,ridge,main?Math.min(1,t*1.8):t)*(side===2?1:-1);z=depth*(1-t)*s}
      const curl=corner*Math.abs(s)**4*(1-t)**1.8
      return V(cx+x,y+rise*(.35*t+.65*t**1.9)+curl+(side>1?.34*(1-s*s)*t*(1-t):0),cz+z)
    }
    const tileColors=[0x39494c,0x485553,0x405358,0x52615d,0x37494d,0x46575b,0x5b6763]
    const tube=(a:T.Vector3,c:T.Vector3,r:number,color:number)=>{
      const delta=c.clone().sub(a)
      roofs.put(tileTube,pottery,a.clone().lerp(c,.5),V(r,delta.length()+.025,r),color,new T.Quaternion().setFromUnitVectors(axis,delta.normalize()))
    }
    for(let side=0;side<4;side++){
      const ns=side<2?Math.ceil(w/.169):Math.ceil(d/.169),nt=9
      for(let i=0;i<ns;i++){
        const s=-1+2*i/ns,s1=-1+2*(i+1)/ns,color=tileColors[Math.floor(rng()*tileColors.length)]
        const tone=new T.Color(color).multiplyScalar(.71)
        for(let j=0;j<nt;j++){
          const a=point(side,s,j/nt),c=point(side,s,(j+1)/nt),e=point(side,s1,(j+1)/nt),f=point(side,s1,j/nt)
          if(main&&side>1&&j>=5){
            roofSurface.quad(a,c,e,f,new T.Color(j%2?0x795741:0x644633))
            if(j===5 || j===7)roofs.link(a,f,.052,.055,timber,GOLD)
            if(i%5===0)roofs.link(a,c,.048,.044,timber,0x512f23)
            continue
          }
          if(side===0 || side===3)roofSurface.quad(a,f,e,c,tone)
          else roofSurface.quad(a,c,e,f,tone)
          tube(a,c,.050,tileColors[(Math.floor(rng()*3)+i)%tileColors.length])
          if(j===0){
            const q=new T.Quaternion().setFromUnitVectors(axis,c.clone().sub(a).normalize())
            roofs.put(tileCap,pottery,a,V(.057,.046,.057),0x69756b,q)
            const down=V(0,-.12,0)
            underSurface.quad(a,a.clone().add(down),f.clone().add(down),f,new T.Color(0x624e36))
            if(i%2===0){
              const p=a.clone().lerp(V(cx,y-.19,cz),.2).add(V(0,-.14,0))
              roofs.link(p,a.clone().add(V(0,-.16,0)),.085,.08,timber,0xa07c56)
            }
          }
        }
        const a=point(side,s,0),c=point(side,s1,0)
        roofs.rod(a.clone().add(V(0,-.12,0)),c.clone().add(V(0,-.12,0)),.042,timber,0xb28951)
        underSurface.tri(a.clone().add(V(0,-.14,0)),V(cx,y-.18,cz),c.clone().add(V(0,-.14,0)),new T.Color(0x594332))
      }
    }
    const ridgeMat=pottery
    for(const sign of [-1,1]){
      for(const s of [-1,1]){
        let last=point(sign===1?0:1,s,0)
        for(let i=1;i<=12;i++){
          const p=point(sign===1?0:1,s,i/12)
          roofs.rod(last.clone().add(V(0,.04,0)),p.clone().add(V(0,.04,0)),.094,ridgeMat,0x416460)
          last=p
        }
        const cornerPt=point(sign===1?0:1,s,0)
        const n=main?.41:.26
        let tail=cornerPt
        for(let k=1;k<=5;k++){
          const u=k/5,tip=cornerPt.clone().add(V(s*n*(1-(1-u)**1.45),n*u**1.75,sign*n*u*.39))
          roofs.rod(tail,tip,.092*(1-u*.85),ridgeMat,k===5?0xc6a265:0x50655e);tail=tip
        }
        for(let j=1;j<=(main?4:2);j++){
          const p=point(sign===1?0:1,s,j*.07)
          roofs.ball(p.x,p.y+.12,p.z,.055,.085,.05,ridgeMat,0x9b946d)
        }
      }
      const end=V(cx+ridge*sign,y+rise,cz)
      roofs.rod(end.clone().add(V(-sign*.21,.08,0)),end.clone().add(V(sign*.13,.40,0)),.125,ridgeMat,0x496763)
      roofs.rod(end.clone().add(V(sign*.11,.33,0)),end.clone().add(V(sign*.28,.54,0)),.079,metal)
      roofs.ball(end.x+sign*.24,end.y+.51,end.z,.093,.117,.087,metal)
    }
    roofs.box(cx,y+rise+.025,cz,ridge*2,.18,.19,pottery,0x41625c)
    roofs.rod(V(cx-ridge,y+rise+.13,cz),V(cx+ridge,y+rise+.13,cz),.065,metal,0xaaa176)
    const finial=main?.22:.16
    roofs.ball(cx,y+rise+.16,cz,finial*.60,finial*.65,finial*.60,metal)
    roofs.rod(V(cx,y+rise+.15,cz),V(cx,y+rise+.49,cz),.034,metal)
  }

  function hall(cx:number,base:number,cz:number,w:number,d:number,h:number,bays:number,title:string,upper:boolean,crowned:boolean){
    const tier=tiers[base>=14?2:base>=11.3?1:0]
    b=tier.body;roofs=tier.roof;roofSurface=tier.tiles;underSurface=tier.soffit
    const front=cz+d/2,zCol=front+.31, facade=front-.17,left=cx-w/2
    b.box(cx,base+.035,cz,w+.72,.18,d+.84,timber,0x543724)
    b.box(cx,base+.16,cz,w+.51,.09,d+.67,timber,0xb48959)
    // Plastered return walls, ochre inset paneling and an open central shrine bay.
    b.box(cx,base+h*.47,cz-d*.46,w-.11,h*.91,.18,pigment,0xc39a68)
    b.box(left+.07,base+h*.48,cz,.14,h*.90,d-.12,pigment,0xc6a57a)
    b.box(left+w-.07,base+h*.48,cz,.14,h*.90,d-.12,pigment,0xc6a57a)
    for(const sg of [-1,1]){
      const side=cx+sg*(w/2+.025)
      for(let j=0;j<3;j++){
        const pz=cz+(j-1)*d*.31
        b.box(side,base+h*.52,pz,.04,h*.53,d*.22,timber,0x674737)
        b.box(side+sg*.025,base+h*.55,pz,.036,h*.38,d*.16,windowMat)
        for(let n=0;n<4;n++)b.box(side+sg*.05,base+h*.55,pz+(n-1.5)*d*.041,.035,h*.40,.035,timber,SHADE)
        for(let n=0;n<3;n++)b.box(side+sg*.055,base+h*(.42+n*.12),pz,.038,.038,d*.17,timber,SHADE)
      }
    }
    const span=w/bays
    for(let j=0;j<bays;j++){
      const x=left+(j+.5)*span
      const open=j===Math.floor(bays/2)&&crowned
      if(!open){
        b.box(x,base+h*.47,facade,span-.055,h*.87,.14,timber,0x9a6d4a)
        b.box(x,base+h*.56,facade+.079,span*.84,h*.53,.035,windowMat,j%3===0?0xeac79c:0xffe5b8)
        b.box(x,base+h*.18,facade+.081,span*.81,h*.17,.04,pigment,RED)
        for(const sg of [-1,1]){
          b.box(x+sg*span*.207,base+h*.18,facade+.109,span*.335,h*.122,.027,timber,0xab7a51)
          b.box(x+sg*span*.207,base+h*.18,facade+.128,span*.275,h*.087,.021,timber,0x976042)
        }
        for(let k=0;k<7;k++)b.box(x+(k-3)*span*.125,base+h*.55,facade+.115,.034,h*.55,.047,timber,SHADE)
        for(let k=0;k<5;k++)b.box(x,base+h*(.32+k*.12),facade+.117,span*.86,.036,.052,timber,SHADE)
        b.box(x,base+h*.52,facade+.128,.055,h*.70,.065,timber,0x845032)
      } else {
        const iz=cz+.03
        b.box(x,base+h*.51,cz-d*.34,span*.85,h*.67,.05,windowMat)
        const figures=title==='三教殿'?[-.42,0,.42]:[0]
        for(const offset of figures){
          const fx=x+offset,scale=figures.length===3?.71:1
          b.ball(fx,base+.40,iz,.31*scale,.15*scale,.19*scale,metal,0xc89a51)
          b.ball(fx,base+.40+.27*scale,iz,.228*scale,.30*scale,.16*scale,metal,0xad803e)
          b.ball(fx,base+.40+.59*scale,iz,.134*scale,.15*scale,.119*scale,metal)
          b.ball(fx,base+.40+.73*scale,iz,.073*scale,.079*scale,.074*scale,pigment,0x67513b)
        }
        b.box(x,base+.27,iz,.83,.18,.51,timber,0x734226)
        for(const sg of [-1,1])b.box(x+sg*span*.422,base+h*.48,facade+.06,span*.13,h*.82,.10,timber,RED)
      }
    }
    for(let j=0;j<=bays;j++){
      const x=left+j*span
      for(const z of [zCol,cz-d/2-.13]){
        b.rod(V(x,base+.08,z),V(x,base+h,z),upper?.086:.104,timber,RED)
        b.box(x,base+.12,z,.236,.135,.236,pigment,0x938977)
        b.rod(V(x,base+h-.27,z),V(x,base+h-.20,z),.109,metal,0xc7a475)
        brackets(b,x,base+h-.08,z,z===zCol?1:-1)
      }
    }
    b.box(cx,base+h-.13,zCol,w+.28,.21,.22,timber,RED)
    b.box(cx,base+h+.013,zCol+.12,w+.29,.142,.08,paintedBeam)
    b.box(cx,base+h+.128,zCol+.18,w+.71,.085,.13,timber,0xa27c4b)
    for(const sg of [-1,1]){
      b.box(cx+sg*w/2,base+h-.10,cz,.2,.20,d+.75,timber,RED)
      lamp(b,cx+sg*(w*.5-.12),base+h-.1,zCol+.19,upper?.95:1.0)
    }
    if(upper){
      rail(b,V(left-.27,base+.19,zCol+.34),V(left+w+.27,base+.19,zCol+.34),.48)
      for(const sg of [-1,1])rail(b,V(cx+sg*(w*.5+.27),base+.19,cz-d/2-.2),V(cx+sg*(w*.5+.27),base+.19,zCol+.34),.48)
    }
    if(title)plaque(b,title,cx,base+h-.21,zCol+.14,title.length===3?1.43:.98)
    roof(cx,base+h+.35,cz+.045,w+(crowned?1.81:1.62),d+1.70,crowned?1.46:.89,crowned)
  }
  // The south hall stands lower than the three-religions shrine across the gorge gallery.
  hall(-10.46,8.35,1.05,7.18,2.50,1.97,5,'南楼',false,false)
  hall(-10.84,11.31,1.05,5.90,2.29,1.91,5,'',true,false)
  hall(-11.44,14.20,1.0,4.34,1.94,1.71,3,'纯阳殿',true,true)
  hall(-5.04,8.35,1.00,2.48,2.04,1.90,2,'',false,true)
  hall(8.58,9.45,1.32,6.64,2.51,2.09,5,'北楼',false,false)
  hall(8.95,12.50,1.31,5.85,2.23,1.99,5,'',true,false)
  hall(9.14,15.52,1.30,5.08,2.07,1.91,3,'三教殿',true,true)
  hall(3.35,9.45,1.05,2.12,1.66,1.73,2,'',false,true)
  hall(13.28,9.45,1.10,1.78,1.60,1.63,1,'',false,true)
  b=tiers[0].body
  // Gallery stair to the upper south landing.
  for(let j=0;j<17;j++){
    const x=-7.81+j*.216, h=10.96-j*.150
    b.box(x,h,2.74,.24,.11,.78,timber,WOOD)
  }
  for(const z of [2.34,3.14]){
    b.link(V(-7.9,10.91,z),V(-4.20,8.39,z),.12,.14,timber,SHADE)
    rail(b,V(-7.89,11.02,z),V(-4.28,8.53,z),.53)
  }
  const roofMat=catchesSnow(std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.62,metalness:.12}))
  const underside=std(0xffffff,{vertexColors:true,side:T.DoubleSide})
  for(const tier of tiers){
    tier.tiles.mesh(tier.roof.group,roofMat);tier.soffit.mesh(tier.roof.group,underside)
    tier.body.finish();tier.roof.finish()
  }
  beams.finish();posts.finish()
  const pointLights:T.PointLight[]=[]
  for(const x of [-10.4,-4.6,7.2,12.7]){
    const light=new T.PointLight(0xff9a46,0,10,2)
    light.position.set(x,deckY(x)+1.6,3.63)
    structure.add(light);pointLights.push(light)
  }
  const glowTexture=canvasTexture(64,64,c=>{
    const grad=c.createRadialGradient(32,32,0,32,32,32)
    grad.addColorStop(0,'rgba(255,192,102,.36)');grad.addColorStop(.15,'rgba(247,167,77,.24)');grad.addColorStop(.52,'rgba(239,137,50,.045)');grad.addColorStop(1,'rgba(226,117,47,0)')
    c.fillStyle=grad;c.fillRect(0,0,64,64)
  })
  const glowMat=new T.SpriteMaterial({map:glowTexture,transparent:true,opacity:.30,blending:T.AdditiveBlending,depthWrite:false})
  lamps.forEach(({pos,parent})=>{const sprite=new T.Sprite(glowMat);sprite.position.copy(pos);sprite.scale.set(1.36,1.36,1);parent.add(sprite)})
  return {
    update(ex:number,t:number,night:boolean,snow:boolean) {
      structure.position.set(0,2.15*ex,8.55*ex)
      roofRig.position.set(0,3.47*ex,8.55*ex)
      tiers.forEach((tier,i)=>{tier.body.group.position.y=tier.roof.group.position.y=i*2.04*ex})
      beamRig.position.set(0,.21*ex,6.32*ex)
      props.position.set(0,-.11*ex,1.80*ex)
      lanternTime.value=t
      snowLevel.value=snow?.89:0
      nightGlow.value=night?1.43:snow?.8:.36
      glowMat.opacity=night?.98:snow?.61:.36
      windowMat.emissiveIntensity=night?.97:snow?.50:.23
      pointLights.forEach((l,i)=>l.intensity=(night?35:snow?8:2)*(1+.023*Math.sin(t*1.30+i*.86)))
    }
  }
}
