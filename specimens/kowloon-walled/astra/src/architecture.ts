import * as T from 'three'
import {recordAssembly,Parts,V,rand,range,pick,canvas,texture,painted,steel,lamp,panel} from './kit'
export const floorH=1.38,groundH=2.25
// Each painted elevation has separate pigment and illumination plates.
function elevation(width:number,floors:number,columns:number,base:string) {
  const w=Math.round(width*79),h=floors*96,{canvas:c,ctx:g}=canvas(w,h),{canvas:e,ctx:l}=canvas(w,h)
  l.fillStyle='#000';l.fillRect(0,0,w,h);g.fillStyle=base;g.fillRect(0,0,w,h)
  for(let i=0;i<5200;i++){
    const x=rand()*w,y=rand()*h
    g.fillStyle=rand()<.52?'rgba(30,29,23,.10)':'rgba(250,230,179,.12)'
    g.fillRect(x,y,range(.5,6),range(.6,5))
  }
  for(let i=0;i<190;i++){
    const x=rand()*w,y=rand()*h,length=range(5,82)
    const bleed=g.createLinearGradient(0,y,0,y+length)
    bleed.addColorStop(0,pick(['#413b3140','#73684648','#56463632']));bleed.addColorStop(1,'#45473400')
    g.fillStyle=bleed;g.fillRect(x,y,range(2,13),length)
  }
  const cell=w/columns
  for(let level=0;level<floors;level++) {
    const y=level*96
    g.fillStyle=pick(['#28221f30','#a58f8320','#d7b58f24','#45514920']);g.fillRect(0,y,w,96)
    const shade=g.createLinearGradient(0,y,0,y+17);shade.addColorStop(0,'#1a201e9c');shade.addColorStop(1,'#24242100');g.fillStyle=shade;g.fillRect(0,y,w,17)
    for(let i=0;i<columns;i++){
      const center=(i+.5)*cell,ww=cell*.70,wwx=center-ww/2,wy=y+22,wh=48
      for(let j=0;j<13;j++){
        let x=wwx+rand()*ww
        g.fillStyle='rgba(41,34,29,'+range(.035,.11)+')';g.fillRect(x,wy+wh,range(1,5),range(7,32))
      }
      g.fillStyle='#42423c';g.fillRect(wwx-4,wy-4,ww+8,wh+10)
      g.fillStyle='#88877a';g.fillRect(wwx-2,wy-2,ww+4,wh+4)
      const lit=rand()<.46
      const color=lit?pick(['#e0b57a','#efd3a0','#9da58e','#cb8554','#b78f62','#d9c59c']):pick(['#25343a','#394846','#3f494b','#343b37','#283133','#62665a'])
      g.fillStyle=color;g.fillRect(wwx,wy,ww,wh)
      l.fillStyle=lit?color:'#101a20';l.fillRect(wwx,wy,ww,wh)
      for(const ct of [g,l]){
        if(!lit && ct===l)continue
        ct.fillStyle=ct===l?'#241c15':'#38352e85';ct.fillRect(wwx,wy+wh*.74,ww,wh*.26)
        for(let z=0;z<4;z++){ct.fillStyle=ct===l?'#27221d':pick(['#5b5147','#6d5f4d','#4d524a']);ct.fillRect(wwx+ww*(.03+z*.2),wy+wh*(.60+z%2*.09),ww*.105,wh*.24)}
        ct.fillStyle=ct===l?'#563e2c':'#8e7964';ct.fillRect(wwx,wy,ww*.18,wh*.92)
        ct.fillStyle=ct===l?'#181a18':'#3e4541';ct.fillRect(center-1.3,wy,2.6,wh);ct.fillRect(wwx,wy+wh*.28,ww,2.4)
      }
      g.fillStyle='#c2b6a0';g.fillRect(wwx-4,wy+wh+2,ww+8,2.5)
      if(rand()<.17){
        g.strokeStyle='#514b436b';g.lineWidth=1
        g.beginPath();g.moveTo(wwx+ww,wy+wh);g.lineTo(wwx+ww+8,wy+wh+5);g.lineTo(wwx+ww+6,wy+wh+17);g.stroke()
      }
    }
  }
  for(let j=0;j<130;j++){let x=rand()*w,y=rand()*h;let grad=g.createLinearGradient(x,y,x,y+75);grad.addColorStop(0,'#372e2626');grad.addColorStop(1,'#50453700');g.fillStyle=grad;g.fillRect(x,y,range(.8,5.2),75)}
  return new T.MeshStandardMaterial({map:texture(c),emissive:0xffffff,emissiveMap:texture(e),emissiveIntensity:.80,roughness:.93})
}
const plaster=['#939083','#a49b85','#87968d','#b09b85','#899395','#a4958a','#9b9c8a']
export type Tower={x:number,z:number,w:number,d:number,n:number,kind?:'open'|'shell'}
export const towers:Tower[]=[
  {x:-11.9,z:-5.8,w:5.1,d:4.9,n:11},{x:-6.2,z:-5.9,w:5.9,d:4.7,n:13},
  {x:-.1,z:-6.1,w:6.1,d:4.7,n:14},{x:5.65,z:-6.3,w:5.3,d:4.35,n:12},{x:11.15,z:-5.5,w:5.7,d:5.35,n:13},
  {x:-12,z:-.75,w:5.6,d:5.25,n:12},{x:-6.25,z:-.9,w:5.9,d:5.0,n:11},
  {x:.05,z:-1.4,w:6.45,d:4.0,n:10,kind:'open'},
  {x:6.0,z:-.85,w:5.35,d:5.20,n:12},{x:11.65,z:-.34,w:5.7,d:4.8,n:10,kind:'open'},
  {x:-11.8,z:4.25,w:5.35,d:4.6,n:10,kind:'shell'},{x:-6.75,z:4.65,w:4.5,d:4.55,n:11,kind:'shell'},
  {x:9.8,z:4.56,w:6.1,d:4.25,n:10,kind:'shell'}]
export const laundry:T.Mesh[]=[]
const fabricColors=['#975749','#b9bfaa','#6c93a0','#ccad89','#5e696d','#c2b69e','#596d83']
function cloth(p:Parts,x:number,y:number,z:number,w:number,h:number,c:string) {
  const shape=new T.PlaneGeometry(w,h,4,3),attr=shape.attributes.position
  for(let i=0;i<attr.count;i++){attr.setZ(i,Math.sin(attr.getX(i)/w*8)*.044+Math.abs(attr.getY(i)/h)*.06)}
  shape.computeVertexNormals();const mat=new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:1})
  const m=new T.Mesh(shape,mat);m.position.set(x,y-h*.5,z);p.group.add(m);laundry.push(m)
}
export function figure(p:Parts,x:number,y:number,z:number,coat:string,scale=1,umbrella=false) {
  recordAssembly('resident')
  const s=scale
  p.ball([x,y+.76*s,z],[.123*s,.16*s,.117*s],'#c49779')
  p.ball([x,y+.84*s,z-.012*s],[.131*s,.091*s,.121*s],'#39332e')
  p.ball([x,y+.49*s,z],[.18*s,.236*s,.114*s],coat)
  for(const side of [-1,1]){
    p.tube([x+.08*s*side,y+.34*s,z],[x+.1*s*side,y+.065*s,z+side*.04*s],.054*s,'#3c4243')
    p.ball([x+.1*s*side,y+.045*s,z+side*.04*s+.03*s],[.065*s,.046*s,.105*s],'#312e2b')
    p.tube([x+side*.14*s,y+.59*s,z],[x+side*.19*s,y+.365*s,z+.055*s],.05*s,coat)
  }
  if(umbrella){
    p.tube([x+.18*s,y+.45*s,z+.04*s],[x+.08*s,y+1.22*s,z+.04*s],.015*s,'#95968d')
    const mat=new T.MeshStandardMaterial({color:'#9abbae',transparent:true,opacity:.50,side:T.DoubleSide,depthWrite:false,roughness:.24})
    const mesh=new T.Mesh(new T.SphereGeometry(.49*s,8,4,0,Math.PI*2,0,Math.PI*.47),mat)
    mesh.position.set(x+.07*s,y+1*s,z);mesh.scale.y=.44;p.group.add(mesh)
    for(let i=0;i<8;i++){const a=i*Math.PI/4;p.tube([x+.07*s,y+1.21*s,z],[x+(.07+Math.cos(a)*.49)*s,y+1.017*s,z+Math.sin(a)*.49*s],.007*s,'#88968b')}
  }
}
function antenna(p:Parts,x:number,y:number,z:number,h:number,angle:number) {
  recordAssembly('television aerial')
  const d=[Math.cos(angle),Math.sin(angle)],c='#acaba0'
  p.tube([x,y,z],[x,y+h,z],.032,c)
  p.tube([x-d[0]*.67,y+h-.08,z-d[1]*.67],[x+d[0]*.67,y+h-.08,z+d[1]*.67],.022,c)
  for(let i=-3;i<=3;i++){
    const w=.29+(3-i)*.042,xx=x+d[0]*i*.21,zz=z+d[1]*i*.21
    p.tube([xx-d[1]*w,y+h,zz+d[0]*w],[xx+d[1]*w,y+h,zz-d[0]*w],.014,'#b3b3a3')
  }
  if(h>2.45)p.tube([x,y+h*.72,z],[x+.52,y,z+.45],.009,'#6c726a')
}
function rooftop(p:Parts,b:Tower,index:number){
  const {x,z,w,d,n}=b,y=groundH+n*floorH
  p.box([x,y+.07,z],[w+.12,.18,d+.1],'#8a8676')
  for(const sign of [-1,1]){
    p.box([x,y+.23,z+sign*d/2],[w,.30,.115],'#a39c88')
    p.box([x+sign*w/2,y+.23,z],[.115,.30,d],'#979681')
  }
  recordAssembly('corrugated penthouse');recordAssembly('water tank')
  const hx=x+w*(index%3===1?.19:-.21),hz=z+d*(index%3===2?.14:-.14),sw=w*(.29+(index%4)*.08),sd=d*(.33+(index%3)*.10),sh=range(.98,1.85)
  p.box([hx,y+sh/2+.14,hz],[sw,sh,sd],pick(['#7c8982','#998773','#687976','#9c9787']))
  p.box([hx,y+.14+sh,hz],[sw+.24,.15,sd+.28],pick(['#796450','#647d7a','#947c67']),steel,[.035,0,0])
  for(let xx=-sw/2;xx<sw/2;xx+=.145)p.box([hx+xx,y+sh+.238,hz],[.035,.041,sd+.25],'#9e9985',steel,[.035,0,0])
  p.box([hx-.26,y+.76,hz+sd/2+.011],[.58,1.18,.04],'#4c574e')
  p.box([hx+.52,y+1.02,hz+sd/2+.03],[.57,.44,.06],'#96a18d')
  const tx=x+w*(index%3===1?-.27:.27),tz=z+d*(index%3===0?.19:-.23),tr=range(.5,.80),th=range(.88,1.65)
  if(index%4!==2){
  for(const a of [-1,1])for(const c of [-1,1])p.box([tx+a*tr*.57,y+.39,tz+c*tr*.57],[.09,.65,.09],'#584b3d',steel)
  p.tube([tx,y+.62,tz],[tx,y+.62+th,tz],tr,'#9aa49a',steel)
  for(let i=0;i<=4;i++)p.tube([tx,y+.63+th*i/4,tz],[tx,y+.66+th*i/4,tz],tr+.02,'#5a655f')
  p.ball([tx,y+.63+th,tz],[tr,.16,tr],'#a8b1a2',steel)
  p.tube([tx+tr,y+.65,tz],[tx+tr,y+.24,tz],.065,'#787b69')
  }else{
    p.box([tx,y+.87,tz],[1.43,1.38,1.39],'#829083',steel)
    for(const sy of [-.44,.44])p.box([tx,y+.88+sy,tz],[1.48,.054,1.44],'#636f63',steel)
    p.tube([tx-.61,y+.80,tz+.67],[tx+.62,y+.80,tz+.67],.036,'#727e70')
  }
  if(index%3===1){
    p.box([x-w*.05,y+.75,z+d*.34],[w*.48,.93,.68],'#85715a')
    for(let k=0;k<5;k++)p.box([x-w*.25+k*w*.095,y+.80,z+d*.34+.352],[w*.071,.45,.023],'#464d44')
    p.box([x-w*.05,y+1.25,z+d*.34],[w*.51,.07,.83],'#6a7c72',steel,[-.09,0,0])
  }
  const ax=x-w*.4,az=z+d*.28
  for(let i=0;i<2+index%4;i++) antenna(p,ax+i*(w*.75/5),y+.16,az+range(-.48,.45),range(1.4,3.75),range(-1,2.5))
  if(index%2===0){
    const lx=x-w*.38,lz=z+d*.36
    for(let i=0;i<2;i++)p.tube([lx+i*w*.62,y+.19,lz],[lx+i*w*.62,y+1.39,lz],.033,'#705b43')
    p.wire([lx,y+1.36,lz],[lx+w*.62,y+1.36,lz],.10,.012,'#a49b83')
    for(let i=0;i<5;i++)cloth(p,lx+.35+i*.53,y+1.30,lz,.39,range(.43,.78),pick(fabricColors))
  }
  if(index===5||index===11){
    figure(p,x+.2,y+.19,z+d*.36,'#ba7147',.9);figure(p,x+.85,y+.19,z+d*.34,'#72989b',.79)
    // Timber pigeon loft with individual nesting boxes.
    p.box([x-w*.35,y+.55,z+.05],[1.1,.78,.83],'#7d6b52')
    for(let i=0;i<3;i++)p.box([x-w*.35-.34+i*.33,y+.6,z+.48],[.22,.31,.04],'#353b33')
  }
}
function wallDetails(p:Parts,b:Tower,side:boolean,cols:number){
  const {x,z,w,d,n}=b,len=side?d:w
  const map=(u:number,y:number,a:number):V=>side?[x+w/2+a,y,z-u]:[x+u,y,z+d/2+a]
  function block(u:number,y:number,a:number,wu:number,hy:number,da:number,c:string,m=painted as T.Material) {
    p.box(map(u,y,a),side?[da,hy,wu]:[wu,hy,da],c,m)
  }
  for(let f=0;f<n;f++){
    const y=groundH+floorH*f
    if(f%3===0||rand()<.42)block(0,y+.015,.025,len+.10,.085,.23,'#8c897a')
    for(let i=0;i<cols;i++){
      const cw=len/cols,u=-len/2+(i+.5)*cw,ww=cw*.77,cy=y+.72
      if(rand()<.69){
        const depth=range(.30,.52),metal=pick(['#807367','#675f53','#878779','#5e6057','#917869'])
        block(u,cy-.43,depth/2,ww+.1,.075,depth+.12,metal)
        block(u,cy+.39,depth/2,ww+.11,.067,depth+.12,rand()>.70?'#88968a':metal,steel)
        for(let j=0;j<=6;j++)block(u+ww*(j/6-.5),cy,depth,.025,.81,.027,metal,steel)
        for(const a of [-.20,.19])block(u,cy+a,depth,ww,.021,.035,metal,steel)
        for(const a of [-1,1]){block(u+a*ww/2,cy,depth/2,.03,.025,depth,metal,steel)}
        if(rand()<.18){block(u+.12,cy-.18,depth+.03,.39,.31,.028,pick(fabricColors))}
      }
      if(rand()<.46){
        const ac=pick(['#b3b2a0','#a4a99b','#bbad94']),ax=u+cw*.25
        block(ax,y+.20,.21,.62,.35,.36,ac)
        block(ax-.075,y+.21,.405,.33,.225,.018,'#60665a')
        for(let l=-1;l<=1;l++)block(ax-.075,y+.21+l*.066,.42,.30,.017,.022,ac)
        block(ax+.195,y+.21,.411,.087,.18,.012,'#8b8d7e')
        p.tube(map(ax+.05,y+.025,.31),map(ax+.05,y-.07,.035),.016,'#695e53')
      }
    }
  }
  for(let i=0;i<2;i++){
    const u=(i===0?-.45:.44)*len+range(-.08,.08),h=groundH+n*floorH
    p.tube(map(u,.3,.18),map(u,h,.18),i?.065:.095,pick(['#b6ae90','#868d75','#8e755f']))
    for(let y=groundH;y<h;y+=floorH*1.4)p.tube(map(u,y,.18),map(u,y+.065,.18),i?.086:.118,'#605f51')
  }
}
export function buildArchitecture(body:Parts,shell:Parts,roofs:Parts,core:Parts,rightShell:Parts) {
  towers.forEach((b,i)=>{
    recordAssembly('tenement block')
    const {x,z,w,d,n}=b,p=b.kind==='shell'?(x>0?rightShell:shell):body,h=n*floorH,cy=groundH+h/2
    if(b.kind!=='open'){
      const color=plaster[i%plaster.length],cols=i%3===1?4:3,sideCols=d>4.5?3:2
      const front=elevation(w,n,cols,color),side=elevation(d,n,sideCols,color)
      p.box([x,cy,z],[w-.018,h,d-.018],color)
      panel(p.group,front,[x,cy,z+d/2],w,h);panel(p.group,front,[x,cy,z-d/2],w,h,Math.PI)
      panel(p.group,side,[x+w/2,cy,z],d,h,Math.PI/2);panel(p.group,side,[x-w/2,cy,z],d,h,-Math.PI/2)
      wallDetails(p,b,false,cols);wallDetails(p,b,true,sideCols)
      p.box([x,groundH/2,z-.2],[w-.2,groundH,d-.42],'#514f43')
    }else cutRooms(core,b,i)
    rooftop(roofs,b,i)
  })
}
function cutRooms(p:Parts,b:Tower,i:number){
  const {x,z,w,d,n}=b,front=z+d/2
  for(let f=0;f<n;f++){
    const y=groundH+floorH*f
    p.box([x,y,z],[w+.12,.135,d+.12],'#b3a48c')
    p.box([x,y+.67,z-d/2],[w,1.29,.20],pick(['#979977','#b19b77','#85958a','#a59e89']))
    p.box([x-w/2,y+.66,z],[.17,1.28,d],'#928777')
    p.box([x+.45,y+.66,z-.15],[.11,1.26,d-.3],pick(['#927965','#a39b87']))
    for(const u of [-w*.48,w*.48])p.box([x+u,y+.67,front-.04],[.14,1.35,.17],'#a59880')
    const hues=['#dca16f','#fdcc8e','#9dba9b','#dcaf79','#bdd2ac']
    for(const u of [-w*.23,w*.26]){
      const gx=x+u,rz=z-d/2+.13
      p.box([gx,y+.72,rz],[1.18,.66,.04],pick(['#67513e','#5e685c','#584a42']))
      p.box([gx,y+.72,rz+.03],[.93,.44,.03],pick(hues),lamp)
      p.box([gx,y+.72,rz+.058],[.04,.45,.02],'#726754')
      // Recessed furniture is visible between slabs at close range.
      const qz=z+.4
      if((f+i)%3===0){
        for(const h of [.31,.84]){p.box([gx,y+h,qz],[1.55,.11,.65],'#6d5040');p.box([gx,y+h+.09,qz],[1.47,.12,.61],'#bba68e');p.box([gx-.53,y+h+.19,qz],[.29,.08,.48],'#d1bda1')}
        for(const s of [-1,1])p.box([gx+s*.72,y+.55,qz+.31],[.048,1.03,.045],'#826e55')
      }else{
        p.box([gx,y+.46,qz],[1.02,.09,.72],f%2?'#866449':'#426e59')
        for(const s of [-1,1])for(const k of [-1,1])p.box([gx+s*.41,y+.23,qz+k*.27],[.055,.45,.055],'#5d4a39')
        for(let s=0;s<3;s++)p.box([gx-.25+s*.15,y+.53,qz+.18],[.1,.055,.07],'#d8cc9c')
        p.box([gx-.76,y+.22,qz+.1],[.32,.08,.33],'#ad8158');p.box([gx-.76,y+.11,qz+.1],[.12,.2,.13],'#6f5943')
      }
      p.box([gx,y+1.16,front-.65],[.96,.048,.07],pick(hues),lamp)
    }
    if(f%3!==1){
      for(const post of [-.48,-.24,0,.24,.48])p.box([x+w*post,y+.30,front],[.032,.54,.035],'#716d5a')
      p.box([x,y+.52,front],[w,.045,.055],'#8b8571')
    }
  }
}
