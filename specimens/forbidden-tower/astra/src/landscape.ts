import * as T from 'three'
import {Workshop,geo,profile,relief,between,random,canvasMap,type P} from './workshop'
import {mat,snowLevel} from './materials'

export function landscape(w:Workshop) {
  const base=w.part('胡桃木展台')
  w.box(base,mat.walnut,[0,-.62,0],[20.3,.52,15.1])
  w.box(base,mat.dark,[0,-.91,0],[19.95,.12,14.8])
  w.box(base,mat.brass,[0,-.39,0],[20.34,.045,15.14])
  w.box(base,mat.walnut,[0,-.27,0],[20.2,.20,15])
  w.box(base,mat.brass,[0,-.17,0],[20.06,.035,14.88])
  w.box(base,mat.dark,[0,-.145,0],[19.96,.035,14.8])
  for(const x of [-9.96,9.96])for(const z of [-7.33,7.33]){
    w.box(base,mat.brass,[x,-.59,z],[.38,.16,.45])
    w.box(base,mat.walnut,[x*.93,-.98,z*.91],[1.10,.20,.95])
  }
  const plaque=canvasMap(960,128,c=>{
    c.fillStyle='#aa8d56';c.fillRect(0,0,960,128)
    for(let i=0;i<1000;i++){c.fillStyle='rgba(48,37,20,.045)';c.fillRect(random()*960,random()*128,between(30,200),.9)}
    c.strokeStyle='#514331';c.lineWidth=2;c.strokeRect(10,10,940,108)
    c.fillStyle='#302c25';c.textAlign='center';c.font='43px "Songti SC",serif';c.fillText('故 宫 角 楼',480,62)
    c.font='22px Georgia';c.fillText('F O R B I D D E N   C O R N E R   T O W E R',480,99)
  })
  w.box(base,new T.MeshStandardMaterial({map:plaque,roughness:.55,metalness:.18}),[1,-.64,7.566],[3.4,.45,.025])
  const wall=w.part('朱红砖砌城台')
  w.box(wall,mat.rubble,[0,.15,-.32],[14.4,.57,10.4])
  w.box(wall,mat.brick,[0,1.43,-.32],[14.08,2.32,10.10])
  w.box(wall,mat.stone,[0,2.59,-.32],[14.20,.12,10.23])
  for(let j=0;j<2;j++)for(let i=0;i<25;i++){
    const x=-7.04+i*.59+((j%2)*.22)
    if(x<7)w.box(wall,mat.stone,[x,.14+j*.22,4.79],[.575,.208,.18],0,new T.Color().setScalar(between(.57,.88)))
  }
  const deck=w.part('汉白玉须弥座',[0,.43,0])
  const mouldings=[[2.67,14.27,10.25,.13],[2.79,14.03,10,.13],[2.88,13.82,9.86,.12],[3,14.04,10.05,.11],[3.11,14.28,10.25,.13]]
  for(const [y,a,b,h] of mouldings)w.box(deck,mat.marble,[0,y,-.32],[a,h,b])
  // Flagstones are laid with staggered cross joints and a fine recessed grout.
  for(let j=0;j<10;j++)for(let i=0;i<14;i++)
    w.box(deck,mat.marble,[i-6.5,3.185,-4.82+j],[.987,.04,.988],0,new T.Color().setScalar(between(.80,1)))
  const post=profile([[.13,0],[.13,.10],[.09,.14],[.085,.52],[.11,.55],[.11,.60],[.07,.62],[.12,.68],[.115,.74],[.07,.80],[.035,.825],[0,.86]],12)
  const screen=relief(s=>{
    s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(.5,.205);s.quadraticCurveTo(.35,.20,.29,.12);s.quadraticCurveTo(.17,.045,0,.12)
    s.quadraticCurveTo(-.17,.045,-.29,.12);s.quadraticCurveTo(-.35,.20,-.5,.205);s.closePath()
  },.10)
  function railing(a:P,b:P,n:number) {
    const dx=(b[0]-a[0])/n,dz=(b[2]-a[2])/n,len=Math.hypot(dx,dz),ang=-Math.atan2(dz,dx)
    for(let i=0;i<=n;i++){
      const x=a[0]+i*dx,z=a[2]+i*dz
      w.put(deck,post,mat.marble,[x,3.20,z])
      if(i<n){
        w.box(deck,mat.marble,[x+dx/2,3.71,z+dz/2],[len,.095,.122],ang)
        w.box(deck,mat.marble,[x+dx/2,3.44,z+dz/2],[len,.065,.11],ang)
        w.put(deck,screen,mat.marble,[x+dx/2,3.23,z+dz/2],[len,1,1],[0,ang,0])
        for(const k of [.26,.5,.74]){
          w.put(deck,geo.timber,mat.marble,[x+dx*k,3.55,z+dz*k],[.041,.22,.041])
          w.put(deck,geo.sphere,mat.marble,[x+dx*k,3.55,z+dz*k],[.059,.057,.059])
        }
      }
    }
  }
  railing([-6.94,0,4.63],[6.94,0,4.63],13);railing([-6.94,0,-5.27],[6.94,0,-5.27],13)
  for(const x of [-6.94,6.94])railing([x,0,-5.27],[x,0,4.63],9)
  for(let i=0;i<7;i++){
    const x=-6+i*2
    w.put(deck,geo.sphere,mat.marble,[x,2.96,4.85],[.12,.105,.22])
    w.put(deck,geo.sphere,mat.marble,[x,2.94,5.08],[.125,.105,.13])
    for(const side of [-1,1])w.put(deck,geo.cone,mat.marble,[x+side*.075,3.04,5.03],[.038,.13,.038],[.3,0,side*.23])
  }
  // A windswept pine is built from tapered boughs, needle fans and irregular pads.
  const pineSpray=canvasMap(256,196,c=>{
    c.lineCap='round'
    const twig=(x:number,y:number,ex:number,ey:number,strength:number)=>{
      c.strokeStyle='#746242';c.lineWidth=strength*1.7;c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke()
      const len=Math.hypot(ex-x,ey-y),dx=(ex-x)/len,dy=(ey-y)/len
      for(let j=0;j<34;j++){
        const t=j/35,xx=x+(ex-x)*t,yy=y+(ey-y)*t
        for(const sign of [-1,1]){
          const l=(5+14*Math.sin(t*Math.PI*.81))*strength*between(.64,1.15),a=between(.5,1.14)*sign
          c.strokeStyle=['#34483b','#45624d','#5b7153','#294836','#77906b'][Math.floor(random()*5)]
          c.lineWidth=between(.95,2.1)*strength;c.beginPath();c.moveTo(xx,yy)
          c.quadraticCurveTo(xx+(dx*Math.cos(a)-dy*Math.sin(a))*l*.65,yy+(dy*Math.cos(a)+dx*Math.sin(a))*l*.65,
            xx+(dx*Math.cos(a)-dy*Math.sin(a))*l,yy+(dy*Math.cos(a)+dx*Math.sin(a))*l-2);c.stroke()
        }
      }
    }
    for(let j=0;j<11;j++){const t=j/11
      for(const side of [-1,1]){
        const x=128+4*Math.sin(t*2),y=183-149*t,ex=x+side*(82-56*t)*between(.64,1.17),ey=y-36-19*t
        twig(x,y,ex,ey,.92)
        twig(x+(ex-x)*.48,y+(ey-y)*.48,ex+side*8,ey+19,.66)
      }
    }twig(128,184,132,12,1)
  })
  const needles=new T.PlaneGeometry(2.08,1.35)
  const needleMat=new T.MeshStandardMaterial({map:pineSpray,side:T.DoubleSide,alphaTest:.31,alphaToCoverage:true,roughness:.96})
  needleMat.onBeforeCompile=shader=>{
    shader.uniforms.snowCoat=snowLevel;shader.fragmentShader='uniform float snowCoat;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float dust=smoothstep(.53,.84,vMapUv.y+sin(vMapUv.x*22.)*.09)*.67*snowCoat;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.46,.46),dust);`)
  }
  const rockShapes=Array.from({length:5},(_,k)=>{
    const g=new T.IcosahedronGeometry(1,2),pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=.89+.13*Math.sin(x*3.4+y*1.9+k)*Math.cos(z*4.-x*2.7)+.043*Math.sin(x*9+z*5+k)
      pos.setXYZ(i,x*r,Math.sign(y)*Math.pow(Math.abs(y),.8)*r,z*r)
    }return g
  })
  function pine(x:number,z:number,h:number,lean:number) {
    const tree=w.part('岸松'),foot=.25,angle=between(0,6)
    const trunk:P[]=[]
    for(let i=0;i<9;i++){
      const t=i/8;trunk.push([x+lean*t+.18*Math.sin(t*5),foot+h*t,z+.26*Math.sin(t*4+angle)])
      if(i)w.stick(tree,mat.bark,trunk[i-1],trunk[i],h*.035*(1-t*.80))
    }
    for(let j=0;j<17;j++){
      const t=.18+.76*(j/17),a=j*2.4+angle,l=h*(.32*(1-t)+.09)*between(.7,1.15)
      const start=trunk[Math.floor(t*8)]
      const knee:P=[start[0]+Math.cos(a)*l*.56,start[1]+h*.035,start[2]+Math.sin(a)*l*.56]
      const tip:P=[start[0]+Math.cos(a)*l,start[1]+h*between(.09,.18),start[2]+Math.sin(a)*l]
      w.stick(tree,mat.bark,start,knee,h*.016*(1-t*.5));w.stick(tree,mat.bark,knee,tip,h*.013*(1-t*.65))
      for(let k=0;k<14;k++){
        const b=between(0,6.283),r=Math.sqrt(random())*l*.56,xx=tip[0]+Math.cos(b)*r,zz=tip[2]+Math.sin(b)*r
        const yy=tip[1]+between(-.06,.10)*h*.38
        const size=h*between(.069,.122)*(1-t*.32)
        for(let spray=0;spray<4;spray++){
          const a=b+spray*1.57
          w.put(tree,needles,needleMat,[xx+Math.cos(a)*size*.19,yy,zz+Math.sin(a)*size*.19],
            [size*.98,size*.80,size],[between(-.75,.11),a,between(-.78,.78)],new T.Color().setScalar(between(.67,1.13)))
        }
      }
    }
  }
  function rockBank(x:number,z:number,len:number) {
    const p=w.part('松石驳岸')
    for(let j=0;j<65;j++){
      const a=between(0,Math.PI*2),r=Math.sqrt(random()),s=between(.18,.64)
      w.put(p,rockShapes[j%5],mat.rock,[x+Math.cos(a)*r*1.35,.05+between(-.11,.31)*(1-r*.55),z+Math.sin(a)*r*len],[s*1.25,s*.66,s],[between(0,.5),between(0,6),between(0,.7)],new T.Color().setHSL(.12+between(0,.04),.07,between(.19,.34)))
    }
  }
  rockBank(-7.62,-.15,5.45);rockBank(7.73,-1.44,4.66)
  pine(-7.8,1.3,4.2,-.54);pine(-7.45,-3.4,3.23,.36);pine(7.66,-2.4,4.27,.56);pine(7.85,-.44,2.95,-.32)
  const shade=canvasMap(256,256,c=>{const g=c.createRadialGradient(128,128,30,128,128,128);g.addColorStop(0,'rgba(0,0,0,.72)');g.addColorStop(.58,'rgba(0,0,0,.47)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,256,256)})
  const shadow=new T.Mesh(new T.PlaneGeometry(29,23),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.12;w.scene.add(shadow)
}
