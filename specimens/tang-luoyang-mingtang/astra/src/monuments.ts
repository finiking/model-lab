import * as T from 'three'
import {surfaces} from './surfaces'
const {sin,cos,PI,tan,abs}=Math, tau=PI*2, V=T.Vector3
type Mat=T.Material
type Point=T.Vector3
const Y=new V(0,1,0)

export function monuments(scene:T.Scene,aniso:number){
  const m=surfaces(aniso)
  const {red,gold,ivory,stone,jade,dark,light,paper,blaze,green,inlay,screens}=m
  const cube=new T.BoxGeometry(),shaft=new T.CylinderGeometry(.5,.5,1,12),ball=new T.SphereGeometry(.5,10,7), gem=new T.OctahedronGeometry(.5),taper=new T.CylinderGeometry(.32,.5,1,10), rod=new T.CylinderGeometry(.5,.5,1,6)
  const plane=new T.PlaneGeometry()
  const cap=new T.IcosahedronGeometry(.5,0)
  const drums=new Map<number,T.CylinderGeometry>()
  const bronze=new T.MeshStandardMaterial({color:0xffc94e,roughness:.25,metalness:.72,emissive:0xff7910,emissiveIntensity:.22})
  bronze.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 reflectedRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float line=exp(-22.*abs(reflectedRay.y-.08));
      float gilding=pow(max(0.,dot(reflectedRay,normalize(vec3(-.38,.74,-.46)))),18.);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      totalEmissiveRadiance+=vec3(1.,.51,.088)*(.82*line+.54*smoothstep(.17,.55,reflectedRay.y)+1.17*rim)
          +vec3(3.8,2.98,1.6)*gilding;
    `)
  }
  const batches=new Map<T.BufferGeometry,Map<Mat,number[]>>()
  const dummy=new T.Object3D()
  const skins:{p:number[],t:number[],i:number[]}={p:[],t:[],i:[]}
  const lamps:Point[]=[]
  const roofs:T.Mesh[]=[]
  let cz=0
  const origin=(y:number,x=0,z=0)=>new V(x,y,z+cz)
  function add(g:T.BufferGeometry,mat:Mat,p:Point,w:number,h:number,d:number,a=0,q?:T.Quaternion){
    if(!batches.has(g))batches.set(g,new Map())
    const batch=batches.get(g)!
    if(!batch.has(mat))batch.set(mat,[])
    dummy.position.copy(p);dummy.scale.set(w,h,d)
    if(q)dummy.quaternion.copy(q)
    else dummy.rotation.set(0,a,0)
    dummy.updateMatrix();batch.get(mat)!.push(...dummy.matrix.elements)
  }
  function beam(mat:Mat,a:Point,b:Point,w:number,d=w,g:T.BufferGeometry=cube){
    const v=b.clone().sub(a),len=v.length()
    if(len<.0001)return
    add(g,mat,a.clone().lerp(b,.5),w,len+.02,d,0,new T.Quaternion().setFromUnitVectors(Y,v.normalize()))
  }
  function frame(a:number) {
    const dx=cos(a),dz=-sin(a)
    return (x:number,y:number,z:number)=>new V(x*dx-z*dz,y,z*dx+x*dz+cz)
  }
  function ring(sides:number,r:number,y:number,h:number,mat:Mat,top=r) {
    const a=PI/sides
    if(mat!==stone&&top===r){
      if(!drums.has(sides))drums.set(sides,new T.CylinderGeometry(1/cos(a),1/cos(a),1,sides,1,false,a))
      add(drums.get(sides)!,mat,origin(y),r,h,r)
      return
    }
    const g=new T.CylinderGeometry(top/cos(a),r/cos(a),h,sides,1,false,a)
    if(mat===stone){
      const uv=g.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*r*.96,uv.getY(i)*(i<(sides+1)*2?h/5:r/3))
    }
    const o=new T.Mesh(g,mat)
    o.position.set(0,y,cz);o.castShadow=o.receiveShadow=true
    scene.add(o)
  }
  function lantern(p:Point,s:number,shade:Mat=paper){
    const pt=(y:number)=>new V(p.x,p.y+y*s,p.z)
    add(shaft,dark,pt(1.05),.064*s,1.17*s,.064*s)
    add(ball,shade,p,1.12*s,1.48*s,1.12*s)
    for(const sign of [-1,1]){
      add(rod,dark,pt(.69*sign),.66*s,.18*s,.66*s)
      add(rod,gold,pt(.584*sign),.74*s,.044*s,.74*s)
    }
    add(taper,red,pt(-1.12),.13*s,.78*s,.13*s)
    add(gem,light,pt(-.89),.26*s,.24*s,.26*s)
    lamps.push(p)
  }
  function rails(a:number,z:number,from:number,to:number,y:number,mat:Mat,s=1) {
    const f=frame(a), dx=to-from,n=Math.max(1,Math.round(dx/(2.85*s)))
    for(let i=0;i<=n;i++){
      const x=from+dx*i/n
      add(cube,mat,f(x,y+.69*s,z),.33*s,1.44*s,.33*s,a)
      add(cube,mat,f(x,y+1.32*s,z),.48*s,.17*s,.48*s,a)
      add(gem,mat===ivory?ivory:gold,f(x,y+1.6*s,z),.42*s,.65*s,.42*s,a)
      if(i!==n){
        for(const j of [1,2])add(cube,mat,f(x+dx*(j/3)/n,y+.68*s,z),.15*s,.96*s,.15*s,a)
      }
    }
    for(const v of [.31,1.11])add(cube,mat,f((from+to)/2,y+v*s,z),dx,.2*s,.25*s,a)
    if(mat!==ivory)add(cube,gold,f((from+to)/2,y+1.24*s,z),dx,.075*s,.26*s,a)
  }
  // Three stacked plinths, carved panels and processional stairs.
  function terrace(n:number,r:number,width:number,h=3) {
    for(let k=0;k<3;k++){
      const y=3+k*h,R=r-k*3.6
      ring(n,R-.35,y+h/2,h,stone,R-.75)
      for(const [dh,radius,dy,mt] of [[.28,R,.25,ivory],[.65,R-.12,.32,stone],[h-.64,R-.32,.22,ivory],[h-.23,R,.46,stone],[h-.46,R+.01,.07,gold]] as const)ring(n,radius,y+dh,dy,mt)
      for(let j=0;j<n;j++){
        const a=j*tau/n,f=frame(a),span=R*tan(PI/n),entry=j%(n/4)===0
        const count=Math.ceil(span/2)
        for(let t=0;t<count;t++){
          const u=((t+.5)/count*2-1)*span
          add(cube,ivory,f(u,y+h/2,R-.44),.5,h-.9,.55,a)
          add(gem,ivory,f(u+span/count,y+h/2,R-.56),1.68,.96,.48,a)
          if(k===0&&t%2===0&&abs(u)>width/2){
            add(cube,dark,f(u,3.3,R+.7),.74,.62,.74,a)
            add(cube,light,f(u,3.79,R+.7),.48,.48,.48,a)
            add(cube,gold,f(u,4.09,R+.7),.71,.14,.71,a)
          }
        }
        if(entry){
          rails(a,R-.48,-span+.54,-width/2-.18,y+h,ivory)
          rails(a,R-.48,width/2+.18,span-.54,y+h,ivory)
        }else rails(a,R-.48,-span+.35,span-.35,y+h,ivory)
      }
    }
    for(let j=0;j<4;j++){
      const a=j*PI/2,f=frame(a),reach=r+15
      for(let k=0;k<3;k++){
        const z=reach-k*7.5,y=3+k*h
        for(let i=0;i<14;i++){
          const dy=(i+1)*h/14
          add(cube,stone,f(0,y+dy/2,z-i*.46),width,dy,.51,a)
          add(cube,ivory,f(0,y+dy-.047,z+.25-i*.46),width,.089,.07,a)
        }
        add(cube,stone,f(0,y+h/2,z-6.91),width,h,1.46,a)
        for(const sign of [-1,1]){
          for(const x of [sign*width*.5,sign*width*.109]){
            const start=f(x,y+.1,z+.14),end=f(x,y+h+.1,z-6.17)
            beam(ivory,start,end,.55,.55)
            beam(ivory,f(x,y+1.25,z+.14),f(x,y+h+1.25,z-6.17),.23,.23)
            for(let l=0;l<=4;l++){
              add(cube,ivory,f(x,y+.75+l*h/4,z+.14-l*1.58),.26,1.34,.26,a)
              add(gem,ivory,f(x,y+1.53+l*h/4,z+.14-l*1.58),.37,.49,.37,a)
            }
          }
          const x=sign*(width/2+1.25)
          add(shaft,stone,f(x,y+1,z),1.12,2,1.12)
          add(taper,gold,f(x,y+2.4,z),1.42,1,1.42)
          add(shaft,light,f(x,y+3.35,z),1.17,1.21,1.17)
          add(taper,dark,f(x,y+4.13,z),1.84,.39,1.84)
          add(gem,gold,f(x,y+4.63,z),.44,.83,.44)
          lamps.push(f(x,y+3.35,z))
        }
        beam(stone,f(0,y+.21,z+.35),f(0,y+h+.21,z-6.32),width*.19,.33)
      }
    }
  }
  function brackets(a:number,x:number,y:number,z:number,s:number){
    const f=frame(a)
    add(cube,red,f(x,y+.63*s,z+.6*s),.59*s,1.94*s,1.19*s,a)
    for(let i=0;i<3;i++){
      let u=.55+i*.47,b=y+i*.52*s,r=z+(.08+i*.62)*s
      add(cube,i===1?red:green,f(x,b,r),s*u*2,.4*s,.6*s,a)
      add(cube,i===1?green:red,f(x,b+.075*s,r+.37*s),.51*s,.43*s,1.84*s,a)
      add(cube,gold,f(x,b+.07*s,r+1.3*s),.42*s,.27*s,.085*s,a)
      for(const sign of [-1,1]){
        const t=x+sign*(u-.13)*s
        add(cube,i===1?gold:red,f(t,b+.264*s,r),.43*s,.32*s,.52*s,a)
        if(i>0)add(cube,green,f(t,b+.12*s,r+.48*s),.35*s,.37*s,1.23*s,a)
      }
    }
    beam(red,f(x,y-.18*s,z+.14*s),f(x,y+1.4*s,z+3.44*s),.3*s,.36*s)
    add(gem,gold,f(x,y+1.4*s,z+3.45*s),.57*s,.53*s,.52*s)
  }
  const inscription=m.plaque('萬象神宮'),tiantang=m.plaque('天 堂')
  function gallery(n:number,r:number,y:number,h:number,bays:number,balcony:number,base=false,tablet?:Mat){
    const s=h/12,top=y+h
    ring(n,r-3.15*s,y+h*.43,h*.86,dark)
    if(!base){
      ring(n,balcony-.5,y-.87,1.1,green,balcony-.2)
      ring(n,balcony,y-.32,.48,red)
      ring(n,balcony+.06,y-.1,.21,gold)
    }
    for(let i=0;i<n;i++){
      const a=i*tau/n,f=frame(a),w=r*tan(PI/n),step=2*w/bays
      const wide=balcony*tan(PI/n)
      const door=(i%(n/4)===0)
      if(!base||!door)rails(a,balcony-.19,-wide+.22,wide-.22,y,base?ivory:red,base?1.18:1)
      else for(const sign of [-1,1]) rails(a,balcony-.19,sign<0?-wide+.3:9.8,sign<0?-9.8:wide-.3,y,ivory,1.18)
      const wall=r-3*s,inside=wall*tan(PI/n)*2/bays
      for(let b=0;b<bays;b++){
        const x=-w+step*b,mid=x+step*.5,sx=mid*wall/r
        const gl=inside*.97
        const isDoor=base&&door&&b===Math.floor(bays/2)
        if(isDoor){
          for(const sign of [-1,1]){
            const dx=sx+gl*.225*sign
            add(cube,red,f(dx,y+h*.36,wall+.15),gl*.44,h*.71,.38,a)
            for(let t=0;t<4;t++)for(let u=-1;u<=1;u++)add(ball,gold,f(dx+u*gl*.124,y+(t*.145+.17)*h,wall+.37),.18,.18,.18)
            add(ball,gold,f(dx-sign*gl*.13,y+h*.33,wall+.44),.48,.65,.24)
          }
        }else{
          for(let j=-1;j<=1;j++){
            const dx=sx+gl*j/3
            add(plane,screens,f(dx,y+h*.42,wall+.02),gl*.32,h*.56,1,a)
            add(cube,red,f(dx+gl*.16,y+h*.4,wall+.09),.13*s,h*.76,.2,a)
            add(cube,red,f(dx,y+h*.12,wall+.09),gl*.3,h*.18,.26,a)
            add(cube,dark,f(dx,y+h*.12,wall+.23),gl*.22,h*.12,.1,a)
            add(gem,gold,f(dx,y+h*.12,wall+.3),gl*.104,h*.061,.13,a)
            add(cube,dark,f(dx,y+h*.51,wall+.09),gl*.33,.128*s,.24,a)
          }
          add(cube,red,f(sx,y+h*.58,wall+.11),inside,.15*s,.24,a)
          add(cube,gold,f(sx,y+h*.22,wall+.17),inside,.1*s,.08,a)
        }
        const rad=1.22*s
        add(taper,red,f(x,y+h*.39,r),rad*1.1,h*.78,rad*1.1)
        for(const u of [.118,.671,.693])add(shaft,gold,f(x,y+u*h,r),rad*(1.15-u*.38),.085*s,rad*(1.15-u*.38))
        for(const [dh,wide,ht,mat] of [[.029,1.47,.058,ivory],[.077,1.24,.046,dark],[.105,1.2,.018,gold],[.72,.94,.022,gold],[.748,1.13,.038,green]] as const)add(shaft,mat,f(x,y+h*dh,r),wide*rad,h*ht,wide*rad)
        brackets(a,x,top-2.41*s,r,s)
        if(step>5.3)brackets(a,mid,top-2.09*s,r,s*.8)
        if(!(tablet&&abs(mid)<step*.55&&door))lantern(f(mid,top-4.16*s,r+1.68*s),s*1.18,b%3===0?light:paper)
        if(base&&b%2===1){
          const p=f(x,y+.48,r+1.07)
          add(shaft,dark,p,.56,.96,.56);add(ball,light,f(x,y+1.08,r+1.07),.5,.51,.5)
          lamps.push(f(x,y+1.28,r+1.07))
        }
        add(plane,inlay,f(mid,top-2.81*s,r+.42*s),step,.69*s,1,a)
      }
      for(const [dy,dist,ht,dep,mat] of [[3,0,.73,.78,red],[3.39,0,.095,.85,gold],[2.41,0,.19,.9,gold],[.63,1.98,.58,.66,red],[.36,2.08,.12,.81,gold],[1.09,1.68,.17,.59,green]] as const){
        add(cube,mat,f(0,top-dy*s,r+dist*s),2*(r+dist*s)*tan(PI/n),ht*s,dep*s,a)
      }
      if(door&&tablet){
        const size=base?10.4:7.5
        add(cube,dark,f(0,top-3.29*s,r+2.06*s),size+.4,size*.32,.56,a)
        add(plane,tablet,f(0,top-3.29*s,r+2.07*s+.3),size,size*.29,1,a)
      }
    }
  }
  function roof(n:number,r:number,upper:number,y:number,h:number,lift:number,s=1,spire=false){
    const k=tan(PI/n),w=k*r,depth=r-upper
    const nx=Math.ceil(w*1.65), ny=16
    for(let i=0;i<n;i++){
      const a=i*tau/n,f=frame(a)
      // Each of the four lower roof planes meets two faces of the octagonal deck.
      const radius=(u:number,v:number)=>{
        const edge=n===4?Math.min(26.8,26.8*Math.SQRT2/(1+abs(u))):upper
        return r-depth*v+(edge-upper)*v*v
      }
      const path=(u:number,v:number,dy=0,dr=0)=>{
        const rad=radius(u,v)
        const z=y+h*(.22*v+.78*v*v)+lift*abs(u)**4.25*(1-v)**2
        return f(u*k*rad,z+dy,rad+dr)
      }
      const {p,t,i:idx}=skins
      const offset=p.length/3
      for(let j=0;j<=ny;j++){
        const v=j/ny
        for(let b=0;b<=nx;b++){
          const u=2*b/nx-1,P=path(u,v)
          p.push(P.x,P.y,P.z);t.push(radius(u,v)*k*u/(4.6*s),(r-radius(u,v))/(5*s))
          let id=offset+j*(nx+1)+b
          if(j>0&&b>0)idx.push(id-nx-2,id-nx-1,id,id-nx-2,id,id-1)
        }
      }
      const cuts=Math.max(14,Math.ceil(w*1.14))
      // Tiered purlins carry the outer rafters, curving up with the hip line.
      for(let j=0;j<cuts;j++){
        const u=j/cuts*2-1,u2=(j+1)/cuts*2-1
        for(const [v,mat] of [[.095,red],[.26,dark],[.415,red]] as const){
          beam(mat,path(u,v,-1.18*s),path(u2,v,-1.18*s),.39*s,.38*s)
          beam(gold,path(u,v,-1.389*s),path(u2,v,-1.389*s),.115*s,.12*s)
        }
      }
      for(let m0=0;m0<cuts;m0++){
        const u=m0/cuts*2-1,u2=(m0+1)/cuts*2-1
        for(const [dy,l,mat,dr] of [[-.71,.74,dark,-.32],[-.9,.31,red,-.15],[-.5,.19,gold,.03],[-.18,.42,green,0],[.055,.12,gold,.06]] as const)
          beam(mat,path(u,0,dy*s,dr*s),path(u2,0,dy*s,dr*s),l*s,l*s)
        for(let j=0;j<3;j++){
          const uu=u+(u2-u)*(j+.5)/3
          const pt=path(uu,0,-.18*s,.18*s)
          add(cap,gold,pt,.32*s,.32*s,.23*s,a)
          beam(j===1?red:dark,path(uu,0,-.67*s,-.22*s),path(uu,.24,-1.15*s),.23*s,.26*s)
          beam(j===1?red:dark,path(uu,.24,-1.15*s),path(uu,.51,-1.32*s),.23*s,.26*s)
        }
      }
      // Raised hip rolls with gilt crest and ceramic ridge guardian silhouettes.
      for(let j=0;j<ny;j++){
        const u=j/ny,v=(j+1)/ny
        beam(green,path(1,u,.34*s),path(1,v,.34*s),.89*s,.83*s,shaft)
        beam(gold,path(1,u,.74*s),path(1,v,.74*s),.31*s,.31*s,rod)
        beam(red,path(1,u,-.48*s),path(1,v,-.48*s),1.05*s,.91*s)
      }
      const tip=path(1,0),d=new V(sin(a+PI/n),0,cos(a+PI/n))
      const point=(u:number,v:number)=>tip.clone().addScaledVector(d,u*s).addScaledVector(Y,v*s)
      for(let b=0;b<9;b++){
        const j=b/9,k=(b+1)/9
        beam(gold,point(-1.85+3*j,.3+j**3*2.3),point(-1.85+3*k,.3+k**3*2.3),(.84-.68*j)*s,(.84-.68*j)*s,rod)
      }
      for(let j=1;j<=(n===4?7:4);j++){
        const at=path(1,j*s*1.28/(depth/cos(PI/n)),1.11*s)
        add(gem,gold,at,.52*s,.93*s,.52*s)
        add(cap,gold,at.clone().addScaledVector(Y,.4*s).addScaledVector(d,.18*s),.34*s,.37*s,.34*s)
      }
      beam(gold,point(-.46,-.34),point(-.46,-2.2),s*.07,s*.07,rod)
      add(taper,bronze,point(-.46,-2.11),s*.71,s*.87,s*.71)
      add(shaft,gold,point(-.46,-2.53),s*.81,s*.11,s*.81)
      add(shaft,bronze,point(-.46,-2.38),s*.73,s*.12,s*.73)
      add(gem,bronze,point(-.46,-1.63),s*.34,s*.36,s*.34)
      add(gem,blaze,point(-.46,-2.82),s*.26,s*.54,s*.26)
      beam(gold,point(-.46,-2.86),point(-.46,-3.84),s*.036,s*.036,rod)
      add(gem,red,point(-.46,-4.02),s*.36,s*.82,s*.36)
      if(n===4||spire)lantern(point(-3.08,-3.53),s*1.32,light)
    }
    ring(n,r-(n===4?9:8),y-1.38*s,.78*s,green,r-(n===4?8:7))
    ring(n,r-(n===4?8.7:7.7),y-1.67*s,.135*s,gold)
    ring(n,r-(n===4?8:7),y+h*.38-.45,h*.86,dark,upper*.66)
  }
  function phoenix(y:number){
    const at=(x:number,h:number,z:number)=>origin(y+h,x,z)
    const spine=[at(-.65,1.13,-1.71),at(0,1.51,0),at(.53,2.36,.87),at(.76,3.54,1.29),at(1.45,4.13,1.64)]
    function curve(mat:Mat,pts:Point[],diam:number,end=.05) {
      const line=new T.CatmullRomCurve3(pts)
      for(let i=0;i<14;i++){
        const d=diam+(end-diam)*i/14
        beam(mat,line.getPoint(i/14),line.getPoint((i+1)/14),d,d,shaft)
      }
    }
    for(const sign of [-1,1]){
      const x=sign*.39
      curve(bronze,[at(x,1.39,.21),at(x,.73,-.15),at(x,.05,.31)],.38,.21)
      for(let j=-1;j<=1;j++){
        curve(bronze,[at(x,.13,.28),at(x+j*.14,.15,.6),at(x+j*.21,.064,1.03)],.18,.04)
      }
    }
    curve(bronze,spine,1.67,.59)
    add(ball,bronze,at(.18,1.68,-.03),1.97,1.64,3.07)
    add(ball,bronze,at(.49,2.19,.71),1.41,1.74,1.55)
    add(ball,bronze,at(1.5,4.14,1.65),1.34,1.15,1.09)
    curve(gold,[at(1.64,4.1,1.76),at(2.23,4.11,1.79),at(2.61,3.85,1.83)],.41)
    for(const side of [-1,1]){
      add(ball,gold,at(1.74,4.28,1.65+.45*side),.36,.36,.22)
      add(ball,dark,at(1.77,4.28,1.65+.57*side),.195,.195,.155)
    }
    for(let j=0;j<3;j++)curve(gold,[at(1.49,4.16,1.64),at(.85,4.46+j*.17,1.34),at(.03-j*.36,5.24+j*.22,.74)],.24)
    for(const side of [-1,1]){
      curve(bronze,[at(0,1.55,0),at(side*2.21,2.7,.03),at(side*3.87,4.53,-.52),at(side*6.4,6.44,-1.3)],1.07)
      for(let j=0;j<8;j++){
        const u=j/8
        curve(bronze,[at(side*.65,1.98,.14),at(side*(1.63+u),1.82+u*1.35,-.58),at(side*(3+1.34*u),1.45+u*2.66,-1.56)],.81,.22)
      }
      for(let j=0;j<12;j++){
        const u=j/12
        curve(j%4===1?gold:bronze,[at(side*(.5+2.82*u),1.68+u*2,.22-u*.69),at(side*(2.7+2.8*u),1.67+u*2.75,-1.2-u),at(side*(4.4+3.6*sin(u*2)),1.21+5.9*u**1.8,-2.5+.44*u)],.79-.17*u,.065)
      }
      for(let j=0;j<5;j++){
        curve(j%3?bronze:gold,[at(-.25,1.41,-.44),at(-1.1+j*.3*side,1.55,-2.3),at(-2.1+side*(1.25+j*.86),.9-j*.25,-3.79),at(-2.7+side*(1.48+j*1.12),-1.26-j*.46,-4.13),at(-3.22+side*(1.78+j*1.13),-1.68-j*.42,-3.07)],.59,.105)
        const tip=at(-3.22+side*(1.78+j*1.13),-1.68-j*.42,-3.07)
        add(ball,bronze,tip,.49,.65,.49)
        add(ball,green,tip.clone().add(new V(.04,0,-.182)),.234,.364,.22)
      }
    }

  }
  terrace(4,56,18)
  gallery(4,38,12,16,11,43.5,true,inscription)
  roof(4,51,24.3,28,10.6,4.8,1.32)
  gallery(8,22.5,39.45,12.65,4,27.6)
  roof(8,34.4,13,52.1,9.25,3.56,1.1)
  gallery(8,13,61.75,10.4,3,16.9,false,inscription)
  roof(8,23.25,.48,72.15,16,3.5,1.14,true)
  for(const [y,r,h,top,mat] of [[87.1,3,.69,2.1,gold],[87.94,2.24,1.02,1.22,blaze],[88.6,1.73,.34,1.73,gold],[89.74,1.22,2.13,.43,gold],[91.24,1.64,.75,1.84,bronze]] as const)ring(12,r,y,h,mat,top)
  add(ball,bronze,origin(89.78),2.22,2.48,2.22)
  phoenix(91.55)
  cz=-127
  terrace(8,35,9,2.45)
  for(let j=0;j<5;j++){
    const y=10.35+21.7*j, r=22-j*2.2,h=13.45-j*.79
    gallery(8,r,y,h,5-Math.floor((j+1)/2),r+3.42,j===0,j===0?tiantang:undefined)
    roof(8,r+10.9,j<4?r-3:.87,y+h,j<4?21.66-h:17.13,3.46,1.06-j*.044,j===4)
    if(j<4){
      ring(8,r-1,y+21.12,.96,red)
      ring(8,r+1.5,y+21.55,.39,gold)
    }
  }
  const fin=124.55
  ring(12,4.42,fin,2.5,gold,1.84)
  add(taper,green,origin(fin+8.68),3.58,18.75,3.58)
  for(let j=0;j<10;j++){
    const r=3.79-j*.266
    ring(16,r,fin+1.71+j*1.61,.66,gold,r*.82)
    ring(16,r-.06,fin+1.42+j*1.61,.12,blaze)
  }
  ring(12,1.1,fin+18.8,6.36,gold,.02)
  add(ball,blaze,origin(fin+18.25),2.83,3.7,2.83)
  for(let j=0;j<8;j++){
    const p=frame(j*PI/4+PI/8)
    let prev=p(0,fin+6,1.42)
    for(let a=1;a<=18;a++){
      const v=a/18
      const next=p(0,fin+6-(14*v+5.9*Math.sin(v*PI)),1.42+15.6*v)
      beam(gold,prev,next,.074);prev=next
    }
  }
  const skin=new T.BufferGeometry()
  skin.setAttribute('position',new T.Float32BufferAttribute(skins.p,3))
  skin.setAttribute('uv',new T.Float32BufferAttribute(skins.t,2))
  skin.setIndex(skins.i);skin.computeVertexNormals()
  const tiles=new T.Mesh(skin,jade);tiles.castShadow=tiles.receiveShadow=true
  scene.add(tiles);roofs.push(tiles)
  const soffit=new T.Mesh(skin,new T.MeshStandardMaterial({side:T.BackSide,color:0x5d2519,emissive:0x2d0b05,roughness:.9}))
  soffit.position.y=-.71
  scene.add(soffit)
  for(const [g,grp] of batches)for(const [mat,arr] of grp){
    const obj=new T.InstancedMesh(g,mat,arr.length/16)
    obj.instanceMatrix.array.set(arr)
    obj.castShadow=mat===red||mat===dark||mat===stone
    obj.receiveShadow=mat!==light&&mat!==paper&&mat!==blaze
    scene.add(obj)
  }
  const pts=new T.BufferGeometry().setFromPoints(lamps)
  const glow=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{intensity:{value:1},scale:{value:1}},
    vertexShader:`uniform float scale;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.); p.z+=1.1;
      gl_Position=projectionMatrix*p;gl_PointSize=clamp(10.*scale/-p.z,2.,196.);
    }`,
    fragmentShader:`uniform float intensity;void main(){
      float r=length(gl_PointCoord-0.5);
      gl_FragColor=vec4(vec3(1.,.254,.026)*intensity*max(0.,exp(-r*10.)-.007),1.);
    }`
  })
  scene.add(new T.Points(pts,glow))
  return (mood:number,power:number,scale:number)=>{
    glow.uniforms.scale.value=scale
    glow.uniforms.intensity.value=[.4,.27,.14][mood]*(1+.32*power)
    roofs[0].material=mood===2?m.snow:m.jade
    m.screens.emissiveIntensity=[1.76,1.44,.81][mood]*(1+.27*power)
    m.gold.emissiveIntensity=[.31,.24,.1][mood]
    m.green.color.setHex(mood===2?0x486c67:0x116b63)
    m.red.emissiveIntensity=[.18,.15,.09][mood]
    bronze.emissiveIntensity=[.19,.17,.099][mood]+.1*power
    m.blaze.emissiveIntensity=[.88,.86,.38][mood]+.48*power
  }
}
