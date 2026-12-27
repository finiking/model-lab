import * as T from 'three'
import {Batch,V,PI,TAU,polar,Glare,iceMaterial} from './ice'
export function makePalace(scene:T.Scene,glow:Glare){
 const ice=iceMaterial(),b=new Batch()
 const ring=(n:number,r:number,fn:(i:number)=>void,offset=0)=>{
  for(let i=0;i<n;i++){
   const a=TAU*i/n+offset
   b.at(polar(r,a),a,()=>fn(i))
  }
 }
 function ledge(y:number,r:number,h:number,k:number,n=8){
   b.cyl(0,y,0,r*.919,r,h,k,n)
   b.cyl(0,y+h*.46,0,r*1.012,r*1.012,.095,7,n,PI/n,.74)
 }
 // The pointed openings are solid voussoirs, with an inset light bead on each face.
 const curves=new Map<string,T.ExtrudeGeometry>()
 function arch(w:number,h:number,th:number,d:number,k:number,lamp:number,lit=true){
  const contour=(r:number,top:number)=>{
   let pts:T.Vector2[]=[]
   for(let side of [-1,1]){
    let arr=[new T.Vector2(side*r,0)]
    for(let j=0;j<=6;j++){
     const f=j/6
     arr.push(new T.Vector2(side*r*(1-f*f),top-w*.67*(1-f)))
    }
    pts.push(...(side<0?arr:arr.reverse()))
   }
   return pts
  }
  const key=[w,h,th,d].join()
  let inner=contour(w/2-th,h-th*1.4)
  if(!curves.has(key)){
    const shape=new T.Shape([...contour(w/2,h),...inner.reverse()])
    curves.set(key,new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,steps:1}))
  }
  b.add(curves.get(key)!,V(0,0,-d*.5),k)
  if(lit)b.path(inner.map(p=>V(p.x,p.y,d*.5+.04)),Math.min(.09,th*.24),lamp,4,1.13)
 }
 function spear(y:number,r:number,h:number,k:number,core=7){
  b.cyl(0,y+h*.45,0,r,.08,h*.90,k,6)
  for(let i=0;i<3;i++){
   let a=TAU*i/3
   b.line(polar(r,a,y),V(0,y+h,0),Math.min(.066,r*.128),core,4,.85)
  }
  b.cyl(0,y+h*.91,0,r*.21,.01,h*.24,core,6)
 }
 function needle(base:number,h:number,r:number,k:number,trim:number){
   b.cyl(0,base+h*.275,0,r,r*.68,h*.55,k)
   ledge(base+h*.5,r*.89,r*.55,k)
   b.cyl(0,base+h*.569,0,r*.71,r*.58,h*.13,k)
   for(let t of [.52,.606])b.cyl(0,base+h*t,0,r*.76,r*.76,.12,trim)
   ring(6,r*.66,()=>b.block(0,base+h*.564,0,.121,h*.09,.118,trim))
   for(let side of [-1,1]){
    b.line(V(r*side*.58,base,r*.78),V(r*side*.37,base+h*.52,r*.56),.064,trim)
   }
   spear(base+h*.62,r*.85,h*.37,k,trim)
 }
 function rosette(radius:number,k:number){
   const pt=(r:number,a:number)=>V(radius*r*Math.cos(a),radius*r*Math.sin(a),0)
   for(let r of [1,.9,.22]){
    let list=Array.from({length:37},(_,i)=>pt(r,TAU*i/36))
    b.path(list,radius*.021,k)
   }
   for(let j=0;j<6;j++){
    let a=PI*j/3+PI/2
    b.line(pt(0,0),pt(.88,a),.047,k)
    b.path([pt(.57,a),pt(.72,a+.24),pt(.82,a),pt(.72,a-.24),pt(.57,a)],.052,k)
    b.path([pt(.13,a),pt(.69,a+PI/6),pt(.13,a+PI/3)],.037,7)
   }
 }
 // Main terrace, stairs and deeply layered entrance portals
 for(let i=0;i<5;i++){
   let r=17.6-i*.86
   b.cyl(0,.34+i*.62,0,r,r,.67,i%2?4:0,12)
   b.cyl(0,.66+i*.62,0,r+.04,r+.04,.09,i%2?8:7,12)
 }
 for(let i=0;i<15;i++){
   let z=20.3-i*.51,w=13-i*.22
   b.block(0,.104+i*.205,z,w,.22,1,0)
   b.block(0,.18+i*.205,z+.5,w,.047,.06,7)
 }
 for(let side of [-1,1])for(let i=0;i<7;i++){
    const z=20-i*1.13,x=side*(6.8-i*.24),h=1.2+i*.46
    b.block(x,h*.5,z,.82,h,1.22,0)
    b.block(x,h+.045,z,.93,.14,1.25,8)
 }
 // Octagonal central lantern and tall flying buttresses
 b.cyl(0,10,0,10.3,8.1,14,4)
 ledge(16.86,9.15,.98,1)
 b.cyl(0,21.4,0,7.2,5.8,9,0)
 ledge(25.7,6.85,.83,0)
 b.cyl(0,29,0,5.45,4.15,6,1)
 ring(8,8.75,()=>{
  b.at(V(0,3,1),0,()=>arch(7.54,13,1.0,1.7,0,7))
  b.at(V(0,3,.9),0,()=>arch(5.13,10.4,.48,1.64,3,8))
  b.line(V(0,4,1),V(0,11,1),.13,8)
  b.at(V(0,17,-2.23),0,()=>arch(4.98,9.9,.6,1.32,1,8))
  b.at(V(0,18,-2.02),0,()=>arch(2.84,7.12,.33,1.1,4,7))
  b.at(V(0,25,-3.44),0,()=>arch(3.18,6.55,.41,1.4,0,7))
 })
 ring(8,10.68,i=>{
   needle(2.95,i%2?19.8:22.6,1.57,0,7)
   b.line(V(0,7,3),V(0,21.8,-3),.82,1,5)
   b.line(V(0,7.3,3.75),V(0,22,-2.25),.108,8)
   b.at(V(0,0,2.95),0,()=>needle(3,12.8,1.19,1,7))
   b.at(V(0,0,-3.52),0,()=>needle(14.5,15.9,1,0,8))
 },PI/8)
 // Stepped entrance gable and traceried rose window
 b.at(V(0,3.04,12.62),0,()=>{
   arch(10.7,15.58,1.12,1.68,1,8)
   b.at(V(0,0,.1),0,()=>arch(8.04,12.74,.7,1.83,0,7))
   b.at(V(0,0,.14),0,()=>arch(6.37,10.21,.44,1.88,4,8))
   // Paired vaulted doors, leaded glass and fanlight.
   for(let i=-5;i<=5;i++){
    const height=6.9-Math.abs(i)*.29-i*i*.056
    b.block(i*.47,height*.5,.13,.46,height,.3,2,0,1.7)
    b.block(i*.47+.22,height*.5,.31,.046,height,.08,8)
   }
   for(let s of [-1,1]){
    for(let y of [.15,1.25,4.3]){
     b.block(s*1.3,y,.36,2.57,.09,.14,8)
    }
    for(let y of [2.68,4.79]){
     const x=s*1.3,r=y>4?.45:1.2
     b.path([V(x,y+r,.41),V(x-r*.62,y,.41),V(x,y-r,.41),V(x+r*.62,y,.41),V(x,y+r,.41)],.08,8)
    }
   }
   b.at(V(0,9.7,1.21),0,()=>rosette(2.1,8))
   for(let s of [-1,1])b.at(V(s*5.3,0,.08),0,()=>needle(0,15.1,.73,0,7))
 })
 // Inverted cut crystal petals, split points and a gold filigree at the crown.
 ring(12,3.04,i=>{
   const h=i%2?35.4:33.3,tip=i%2?4.65:3.44
   const left=V(-1.7,30,1.8),right=V(1.7,30,1.8),top=V(0,h,tip),foot=V(0,25,-.32)
   for(let s of [-1,1]){
    let a=s===1?left:right
    let g=new T.BufferGeometry().setFromPoints([foot,a,V(0,30,tip*.86),V(0,30,tip*.86),a,top]);g.computeVertexNormals()
    b.add(g,V(),i%2?0:1)
    b.path([foot,a,top],.085,8)
   }
   b.line(foot,top,.177,7)
   b.cyl(0,h,tip,.26,0,.82,8,5)
 })
 b.cyl(0,33,0,3.32,1.38,6,0)
 ledge(35.6,2.34,.66,1)
 spear(35.75,1.92,6.25,0,8)
 // Cut star finial
 for(let a of [0,PI/2]){
  b.at(V(0,42.18,0),a,()=>{
    const star:T.Vector2[]=[]
    for(let i=0;i<16;i++){
      let r=i%2?.48:i%4?1.19:2.08
      star.push(new T.Vector2(r*Math.cos(i*PI/8),r*Math.sin(i*PI/8)*1.29))
    }
    b.add(new T.ExtrudeGeometry(new T.Shape(star),{depth:.12,bevelEnabled:false}),V(0,0,-.06),8,V(1,1,1),undefined,1.85)
  })
 }
 glow.add(V(0,42.2,.5),17,0xffde93,2.66)
 for(let s of [-1,1]){
  glow.add(V(4.12*s,25.46,10),6,0x68cfff,1.65)
  glow.add(V(s*7,1.4,21),5)
 }
 glow.add(V(0,12.7,14.4),7,0xffbc55,1.24)
 // Russian Baroque roofs. Each rib follows a twisted meridian.
 function dome(y:number,r:number,k:number,rib:number){
  const profile=[[.67,0],[.95,.19],[1.06,.48],[1.03,.72],[.88,.97],[.6,1.2],[.29,1.4],[.11,1.61],[.013,1.9]]
  let shape=new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(u,v)),24)
  b.add(shape,V(0,y,0),k,V(r,r,r))
  for(let j=0;j<16;j++){
   let chain=profile.map(([u,v])=>polar((u+.012)*r,TAU*j/16+v*.5,y+v*r))
   b.path(chain,r*.026,j%2===0?rib:k===2?8:7,4,j%2?.62:1.25)
  }
  b.cyl(0,y+r*1.91,0,.26,.02,r*.54,rib,6)
  b.line(V(-.41,y+r*2.05,0),V(.41,y+r*2.05,0),.071,rib)
  b.cyl(0,y+r*1.74,0,.37,.25,.52,2)
 }
 function palaceTower(y:number,r:number,k:number,roof:number,windows=8){
   b.cyl(0,y*.38,0,r*1.07,r,y*.76,k,windows)
   for(let j of [.08,.14,.61,.7])ledge(y*j,1.145*r,r*.165,k,windows)
   b.cyl(0,y*.856,0,r*.89,r*.85,y*.33,4,windows)
   ring(windows,r*.814,()=>{
    b.at(V(0,y*.735,0),0,()=>arch(r*.657,y*.271,r*.124,r*.22,1,8))
   })
   ledge(y,r*1.01,.58,k,windows)
   dome(y+.3,r*1.07,roof,8)
 }
 function parapet(w:number,h:number,d:number){
   b.block(0,h/2,0,w,h,d,4)
   for(let j of [1.1,h-1,h]){
    b.block(0,j,0,w+.4,.4,d+.45,0)
    b.block(0,j+.21,0,w+.45,.086,d+.47,7)
   }
   const count=Math.round(w/3.25)
   for(let i=0;i<count;i++){
    const x=w*((i+.5)/count-.5)
    b.at(V(x,.35,d/2+.14),0,()=>arch(w/count-.06,h-1.5,.46,.78,0,i%2?7:8))
    for(let j of [-.7,.7])b.block(x+j,h+.62,d/2,.82,1.25,1.12,1)
   }
 }
 for(const s of [-1,1]){
  b.at(V(s*32,0,-8.2),0,()=>parapet(40,8.45,7.3))
  b.at(V(s*33,0,-4),0,()=>palaceTower(16.3,5.5,0,2,12))
  b.at(V(s*23.05,0,.5),0,()=>palaceTower(11.6,3.57,3,0))
  b.at(V(s*45.5,0,-.6),0,()=>palaceTower(12.65,3.87,0,3))
  b.at(V(s*39.46,0,-13.25),0,()=>palaceTower(17.92,3.92,3,1))
  b.at(V(s*28,0,-14.7),0,()=>palaceTower(18.45,3.24,0,3))
  b.at(V(s*15.5,0,-2.3),0,()=>needle(0,24.34,2.68,3,8))
  for(let j=0;j<2;j++){
    const x=s*(28.21+j*9.68)
    b.at(V(x,0,3.2),0,()=>needle(0,16.7,1.67,1,7))
  }
  b.at(V(s*33,0,3.48),0,()=>{
    arch(8.46,11.83,1.06,3.1,0,8)
    b.at(V(0,0,.25),0,()=>arch(5.65,8.76,.62,3.3,1,7))
    for(let i=-2;i<=2;i++)b.block(i*.78,2.78,.2,.7,5.66-.36*Math.abs(i),.46,2,0,1.41)
    b.at(V(0,7,2.04),0,()=>rosette(1.57,8))
  })
  glow.add(V(s*33,29.3,-3.45),8,0xffb051,1.43)
  glow.add(V(s*33,4,6),9,0xffb342,.75)
  for(let x of [23,45.5]){
    glow.add(V(s*x,x<25?20:21.9,1.15),5.4,0xffdf94,1.95)
  }
  glow.add(V(15.55*s,24.3,-1.9),5,0xfac486,2.15)
  for(let i=0;i<4;i++){
    glow.add(V(s*(26+i*6.23),6.22,10.12+i*.28),3.48,0x57ceff,.89)
  }
  // Faceted freestanding gateways flanking the rink
  if(s<0)b.at(V(-19.6,0,40.3),.24,()=>{
   arch(7.66,8.57,.78,1.9,0,7)
   b.at(V(0,0,.16),0,()=>arch(6.38,7.39,.28,1.37,1,8))
   for(let side of [-1,1]){
    b.at(V(side*3.49,0,0),0,()=>needle(0,7.7,.655,1,8))
   }
   b.at(V(0,7.73,1.08),0,()=>rosette(.72,8))
  })
  // Stepped frozen cascades flowing away from the central terrace
  for(let i=0;i<13;i++){
   const x=s*(13.72+.76*i),y=2.96+4.95*Math.exp(-i*.16)+.51*Math.sin(i*2)
   b.cyl(x,y/2,6.7,.58,.46,y,i%3?0:1,6)
   b.cyl(x,y*.25,7.6,.67,.53,y*.55,i%3?1:0,6)
   b.cyl(x,y*.11,8.64,.71,.56,y*.24,0,6)
   b.line(V(x,0,7.17),V(x,y,7.17),.051,7)
  }
  // Processional arcades, open to the plaza
  for(let i=0;i<4;i++){
   b.at(V(s*(26+i*6.23),0,9+i*.28),-.045*s,()=>{
     arch(6.54,6.98,.82,1.76,i%2?1:0,i%2?7:8)
     b.at(V(3.08,0,0),0,()=>needle(0,8.6,.68,0,8))
   })
  }
 }
 // Ice gardens on the north promenade. The small lantern towers and
 // cut crystal flowers lead from the launch ramp to the wheel station.
 function garden(x:number,z:number,size:number,k:number){
   b.at(V(x,0,z),.13,()=>{
    b.cyl(0,.46,0,size*.71,size*.62,.93,0,12)
    b.cyl(0,.95,0,size*.65,size*.65,.18,7,12)
    ring(8,size*.43,(i)=>{
     let end=V(0,size*(i%2?.45:.67),size*(i%2?.19:.32))
     b.line(V(0,.8,-size*.2),end,size*.119,i%2?k:1,5)
     b.line(end,end.clone().multiplyScalar(1.16),.133,i%2?8:7,5)
    })
    spear(.72,size*.248,size*1.09,k,7)
    ring(8,size*.84,i=>{
     const a=PI*.25
     b.line(V(),V(0,.92,0),.331,k,5)
     b.line(V(0,.92,0),V(0,1.49,0),.203,8,6)
     if(i%2===0)b.line(V(0,1.04,0),polar(size*.84,a,1.04).sub(V(0,0,size*.84)),.09,7)
    })
   })
   glow.add(V(x,size*1.12+.88,z),size*1.5,k===3?0x8369ff:0x44dbff,2.63)
 }
 for(const [x,z,s,k] of [[-102,-62,10,3],[-110,-18,7,1],[-28,-98,7,3],[8,-107,6,1],[39,-112,11,3],[84,-111,7,1],[104,-26,9,3],[71,2,6,1],[94,49,8,0],[12,-67,5,3],[-39,-27,6,1]])garden(x,z,s,k)
 for(const [x,z] of [[-119,-69],[64,-109],[105,-147],[135,-150],[-86,27]]){
  b.at(V(x,0,z),0,()=>{
    for(let j=0;j<3;j++){
     let y=j*3,r=4-j*.84
     b.cyl(0,y+1.32,0,r*.76,r*.63,2.92,j%2?1:0)
     b.cyl(0,y+2.64,0,r,r*.53,.88,3)
     b.cyl(0,y+2.24,0,r,r,.19,8)
     ring(8,r*.68,()=>b.line(V(0,y,0),V(0,y+2.41,0),.085,7))
    }
    spear(8.7,1.67,5.02,0,8)
  })
  glow.add(V(x,14,z),9,0xffc857,2)
 }
 const mesh=b.make(ice.mat)
 scene.add(mesh)
 return ice.update
}
