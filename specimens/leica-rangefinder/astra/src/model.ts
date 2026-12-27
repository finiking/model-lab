import * as T from 'three'

const TAU = Math.PI * 2
const alloy = (color: T.ColorRepresentation, metalness=0.85, roughness=0.28) => new T.MeshStandardMaterial({ color, metalness, roughness })
function texture(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void) {
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  paint(c.getContext('2d')!)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace; t.anisotropy=8
  return t
}
function materialPrint(t:T.Texture) {
  return new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
function mesh(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0) {
  const o=new T.Mesh(g,m); o.position.set(x,y,z); parent.add(o); return o
}
function box(p:T.Object3D,w:number,h:number,d:number,m:T.Material,x=0,y=0,z=0) {return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
function cylinder(p:T.Object3D,r:number,h:number,m:T.Material,x:number,y:number,z:number,front=false,segments=64) {
  const o=mesh(p,new T.CylinderGeometry(r,r,h,segments),m,x,y,z)
  if(front)o.rotation.x=Math.PI/2
  return o
}
function rounded(w:number,h:number,r:number) {
  const s=new T.Shape(), x=-w/2,y=-h/2
  s.moveTo(x+r,y); s.lineTo(-x-r,y); s.quadraticCurveTo(-x,y,-x,y+r)
  s.lineTo(-x,-y-r); s.quadraticCurveTo(-x,-y,-x-r,-y); s.lineTo(x+r,-y)
  s.quadraticCurveTo(x,-y,x,-y-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y)
  return s
}
function extrusion(s:T.Shape,depth:number,bevel:number) {
  return new T.ExtrudeGeometry(s,{depth,curveSegments:18,bevelEnabled:bevel>0,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,steps:1})
}
function plate(p:T.Object3D,w:number,d:number,h:number,r:number,m:T.Material,y:number,b=.02){
  const o=mesh(p,extrusion(rounded(w,d,r),h,b),m,0,y,0); o.rotation.x=-Math.PI/2;return o
}
function windowPlate(p:T.Object3D,w:number,h:number,d:number,r:number,m:T.Material,x:number,y:number,z:number,b=.015){
  return mesh(p,extrusion(rounded(w,h,r),d,b),m,x,y,z)
}
function ring(p:T.Object3D,rad:number,tube:number,m:T.Material,x:number,y:number,z:number){
  return mesh(p,new T.TorusGeometry(rad,tube,8,112),m,x,y,z)
}
function label(p:T.Object3D,caption:string,w:number,h:number,x:number,y:number,z:number,color:string,font='500 74px Arial'){
  const t=texture(1024,256,c=>{
    c.font=font;c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=color
    const size=c.measureText(caption),height=size.actualBoundingBoxAscent+size.actualBoundingBoxDescent
    c.translate(512,128);c.scale(900/Math.max(1,size.width),170/Math.max(1,height))
    c.fillText(caption,0,(size.actualBoundingBoxAscent-size.actualBoundingBoxDescent)/2)
  })
  return mesh(p,new T.PlaneGeometry(w,h),materialPrint(t),x,y,z)
}
function knurl(p:T.Object3D,r:number,h:number,count:number,m:T.Material,x:number,y:number,z:number,front=false,wide=false) {
  const g=new T.Group();p.add(g);g.position.set(x,y,z); if(front)g.rotation.x=Math.PI/2
  const bars=new T.InstancedMesh(new T.BoxGeometry(TAU*r/count*.50,h,wide?.036:.022),m,count)
  const q=new T.Object3D()
  for(let i=0;i<count;i++){const a=i/count*TAU;q.rotation.set(0,a,0);q.position.set(Math.sin(a)*r,0,Math.cos(a)*r);q.updateMatrix();bars.setMatrixAt(i,q.matrix)}
  g.add(bars)
}
function annular(p:T.Object3D,outer:number,inner:number,depth:number,m:T.Material,x:number,y:number,z:number) {
  const s=new T.Shape();s.absarc(0,0,outer,0,TAU,false)
  const hole=new T.Path();hole.absarc(0,0,inner,0,TAU,true);s.holes.push(hole)
  const o=mesh(p,extrusion(s,depth,.008),m,x,y,z);return o
}

export function makeCamera(){
  const body=new T.Group()
  const silver=alloy(0xc1c2b9,.89,.27), edge=alloy(0xe1e0d7,.96,.17), steel=alloy(0x666d69,.90,.26)
  const black=alloy(0x202220,.56,.34), blackSilk=alloy(0x252623,.51,.35), recess=alloy(0x111310,.32,.41)
  const brass=alloy(0xad7b36,.78,.32), brassEdge=alloy(0xe1b573,.84,.25), darkBrass=alloy(0x816237,.81,.36)
  brass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vMachined;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMachined=position.xy;')
    shader.fragmentShader='varying vec2 vMachined;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float latheAngle=atan(vMachined.y,vMachined.x);
      float latheRadius=length(vMachined);
      float polish=.88+.16*cos(latheAngle*2.-.88)+.028*sin(latheRadius*630.);
      diffuseColor.rgb*=vec3(polish,polish*.99,.98*polish);`)
  }
  const glass=new T.MeshPhysicalMaterial({color:0x73918b,metalness:.25,roughness:.13,transparent:true,opacity:.20,depthWrite:false,side:T.FrontSide,clearcoat:1,clearcoatRoughness:.04})
  const shellParts:T.Object3D[]=[]
  const screw=(p:T.Object3D,x:number,y:number,z:number,r:number,front=true)=>{
    cylinder(p,r,.026,edge,x,y,z,front,24)
    const slit=box(p,r*1.35,front?.014:.007,front?.008:.017,recess,x,y+(front?0:.015),z+(front?.015:0))
    if(front)slit.rotation.z=.38;else slit.rotation.y=.45
  }
  const brushing=texture(512,128,c=>{
    const pixels=c.createImageData(512,128)
    let seed=719
    function noise(){seed=(seed*16807)%2147483647;return seed/2147483647}
    for(let y=0;y<128;y++){const line=(noise()-.5)*31;for(let x=0;x<512;x++){
      const p=(y*512+x)*4,v=208+line+(noise()-.5)*18
      pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=v;pixels.data[p+3]=255
    }}
    c.putImageData(pixels,0,0)
  })
  brushing.wrapS=brushing.wrapT=T.RepeatWrapping;brushing.repeat.set(.8,2)
  silver.roughnessMap=brushing;silver.roughness=.39
  // Machined base plate, chassis posts and formed upper housing.
  plate(body,6.36,1.86,.16,.50,silver,-1.48,.058)
  plate(body,6.38,1.88,.037,.50,edge,-1.29,.014)
  plate(body,6.28,1.79,.07,.47,blackSilk,-1.25)
  plate(body,6.33,1.83,.075,.48,black,.72)
  plate(body,6.36,1.86,.57,.49,silver,.81,.055)
  plate(body,6.40,1.88,.035,.51,edge,.79,.014)
  plate(body,6.26,1.77,.026,.44,silver,1.419,.018)
  const casing=plate(body,6.36,1.86,1.93,.5,glass,-1.18,.028)
  casing.renderOrder=4;shellParts.push(casing)
  for(const x of [-2.96,2.96]){
    for(const z of [-.59,.59]){cylinder(body,.046,1.94,steel,x,-.20,z);cylinder(body,.081,.11,brass,x,.61,z)}
    const lug=ring(body,.125,.042,steel,x*1.085,.53,0);lug.rotation.y=Math.PI*.18
    cylinder(body,.11,.12,edge,x*1.064,.54,0,true)
  }
  // Transparent moulded body with metal seams, a back chassis, and wheel bearings.
  const frameMetal=alloy(0x454940,.68,.36)
  windowPlate(body,5.84,1.88,.07,.18,frameMetal,0,-.20,-.73,.035)
  // Cut out the exposure gate in the rear cover.
  const rear=body.children[body.children.length-1] as T.Mesh
  const backShape=rounded(5.84,1.88,.18),gate=new T.Path()
  gate.moveTo(-1.6,-.69);gate.lineTo(-1.6,.69);gate.lineTo(1.6,.69);gate.lineTo(1.6,-.69);gate.closePath()
  backShape.holes.push(gate);rear.geometry.dispose();rear.geometry=extrusion(backShape,.08,.028)
  for(const y of [-1.14,.67]){
    plate(body,6.34,1.84,.025,.50,steel,y,.009)
    for(const z of [-.765,.79])box(body,5.66,.042,.055,frameMetal,0,y+.045,z)
  }
  const support=windowPlate(body,2.26,1.66,.08,.25,blackSilk,-1.73,-.18,.30,.03)
  support.rotation.z=-.037
  for(const [x,y] of [[-1.53,-.20],[-2.56,.32],[-2.63,-.62],[1.60,.24],[1.39,-.57]]){
    cylinder(body,.25,.22,darkBrass,x,y,.44,true)
    cylinder(body,.18,.26,steel,x,y,.55,true)
  }
  for(const x of [-2.90,2.90]){
    const stanchion=box(body,.056,1.83,.04,steel,x,-.20,.806)
    stanchion.rotation.z=x<0?.009:-.009
    for(const y of [-1.04,.62]){
      box(body,.27,.125,.055,blackSilk,x*.99,y,.785)
      screw(body,x*.99,y,.825,.035)
    }
  }
  // Brass train with true tooth counts on a common module, bored wheels and recessed hubs.
  const gears:{group:T.Group,teeth:number,sign:number}[]=[]
  function gear(x:number,y:number,z:number,n:number,sign:number,phase=0,module=.068,bored=true,driverTeeth=n){
    const pitch=n*module/2,R=pitch+module*.55,root=pitch-module*.67
    const g=new T.Group();g.position.set(x,y,z);body.add(g)
    const s=new T.Shape()
    for(let i=0;i<n;i++){
      for(const [fraction,radius] of [[-.48,root],[-.31,root],[-.18,R],[.12,R],[.30,root],[.46,root]]){
        const a=TAU*(i+fraction)/n+phase,px=Math.cos(a)*radius,py=Math.sin(a)*radius
        if(i===0&&fraction===-.48)s.moveTo(px,py);else s.lineTo(px,py)
      }
    }
    s.closePath()
    if(bored&&n>12){
      const count=n>18?6:4
      for(let i=0;i<count;i++){
        const a=i*TAU/count,h=new T.Path()
        h.absarc(Math.cos(a)*pitch*.59,Math.sin(a)*pitch*.59,pitch*.205,0,TAU,true);s.holes.push(h)
      }
    }
    mesh(g,extrusion(s,.072,.008),brass)
    ring(g,pitch*.83,.012,brassEdge,0,0,.079)
    cylinder(g,pitch*.26,.08,darkBrass,0,0,.095,true,32)
    cylinder(g,pitch*.19,.035,brassEdge,0,0,.145,true,32)
    screw(g,0,0,.17,pitch*.105)
    cylinder(g,.085,.70,steel,0,0,-.24,true,24)
    gears.push({group:g,teeth:driverTeeth,sign});return g
  }
  function matingPhase(dx:number,dy:number,driver:number,driven:number){
    const a=Math.atan2(dy,dx)
    return (a+Math.PI+(a*driver-Math.PI)/driven)%(TAU/driven)
  }
  gear(-2.56,.32,.52,26,-1,.09,.035,true,10)
  gear(-2.63,-.62,.52,24,-1,.15,.035,true,11)
  gear(-1.53,-.20,.76,24,1)
  gear(-2.56,.32,.76,10,-1,matingPhase(-1.03,.52,24,10))
  gear(-2.63,-.62,.76,11,-1,matingPhase(-1.10,-.42,24,11))
  gear(-.70,.51,.76,8,-1,matingPhase(.83,.71,24,8))
  gear(1.60,.24,.65,14,1)
  gear(1.39,-.57,.64,11,-1,matingPhase(-.21,-.81,14,11))
  // Rear focal plane and two cloth curtains. Rails and film remain visible from the reverse.
  windowPlate(body,3.5,1.63,.11,.07,black,0,-.23,-.45)
  const curtainA=new T.Group(),curtainB=new T.Group()
  const cloth=alloy(0x282a26,.23,.82)
  const weave=texture(64,64,c=>{c.fillStyle='#777';c.fillRect(0,0,64,64);for(let i=0;i<64;i+=3){c.fillStyle='#626262';c.fillRect(i,0,1,64);c.fillStyle='#999';c.fillRect(0,i,64,1)}})
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(7,4);cloth.bumpMap=weave;cloth.bumpScale=.013
  for(const [idx,curtain] of [curtainA,curtainB].entries()){
    body.add(curtain);curtain.position.set(idx?3.11:0,-.23,-.49+idx*.02)
    box(curtain,3.08,1.22,.023,cloth)
    for(let j=0;j<40;j++)box(curtain,.011,1.21,.025,blackSilk,-1.51+j*.077,0,-.003)
    box(curtain,.043,1.24,.045,steel,1.52,0,-.012)
  }
  for(const y of [-.98,.51]){
    box(body,3.73,.106,.12,steel,0,y,-.57)
    box(body,3.7,.023,.025,edge,0,y+.035,-.64)
    for(const x of [-1.73,1.73]){const s=cylinder(body,.042,.035,brassEdge,x,y,-.65,true);s.rotation.x=-Math.PI/2}
  }
  // Rollers, curtain bearings and polished guide rails flank the film gate.
  for(const x of [-1.85,1.85]){
    cylinder(body,.122,1.64,blackSilk,x,-.23,-.47)
    for(const y of [-1.025,.54]){
      cylinder(body,.16,.08,brass,x,y,-.47)
      box(body,.36,.13,.08,blackSilk,x,y,-.73)
      const cap=cylinder(body,.041,.048,edge,x,y,-.80,true,16)
      cap.rotation.x=-Math.PI/2
    }
  }
  for(const x of [-2.55,2.55]){
    for(const y of [-.86,.42])cylinder(body,.054,.026,steel,x,y,-.744,true,24)
  }
  const tripod=cylinder(body,.228,.030,steel,.83,-1.546,0)
  cylinder(tripod,.121,.034,recess,0,-.012,0)
  for(const x of [-2.25,2.25])cylinder(body,.15,.030,black,x,-1.548,0)
  const filmTex=texture(1024,256,c=>{
    c.fillStyle='#584433';c.fillRect(0,0,1024,256)
    for(let i=0;i<32;i++)for(const y of [9,235]){c.fillStyle='#c4bdaa';c.fillRect(i*32+8,y,16,12)}
    for(let i=0;i<8;i++){c.strokeStyle='#816545';c.strokeRect(i*128+3,34,121,186);c.font='9px monospace';c.fillStyle='#d4ab62';c.fillText('400   '+(i+1),i*128+4,231)}
  })
  filmTex.wrapS=T.RepeatWrapping
  const filmMat=alloy(0xffffff,.26,.38);filmMat.map=filmTex;filmMat.side=T.DoubleSide
  mesh(body,new T.PlaneGeometry(5.32,1.54),filmMat,0,-.22,-.30)
  const takeup=new T.Group();body.add(takeup);takeup.position.set(-2.50,-.20,-.08)
  cylinder(takeup,.41,1.67,blackSilk,0,0,0)
  for(const y of [-.80,.80])cylinder(takeup,.48,.075,brass,0,y,0)
  for(let i=0;i<12;i++){const a=TAU*i/12;box(takeup,.035,1.49,.036,steel,Math.sin(a)*.41,0,Math.cos(a)*.41)}
  const cassette=new T.Group();body.add(cassette);cassette.position.set(2.41,-.23,.02)
  const canTex=texture(1536,640,c=>{
    c.fillStyle='#cca349';c.fillRect(0,0,1536,640)
    c.fillStyle='#cc9d37';c.fillRect(0,0,1536,96)
    c.fillStyle='#35352b';c.fillRect(0,420,1536,220)
    c.fillStyle='#ab593a';c.fillRect(0,405,1536,16)
    for(let i=0;i<3;i++) {
      let x=512*i+16;c.fillStyle='#292c25';c.font='bold 39px Arial';c.fillText('COLOR NEGATIVE',x,145)
      c.font='bold 155px Arial';c.fillText('400',x,330)
      c.font='bold 31px monospace';c.fillText('135  /  36 EXP.',x,386)
      c.fillStyle='#e8dfb9';c.font='bold 27px monospace';c.fillText('PANCHROMATIC',x,483)
      for(let j=0;j<54;j++)c.fillRect(x+j*7,516,1+(j*17%5),74)
    }
  })
  const canMat=alloy(0xffffff,.34,.32);canMat.map=canTex
  cylinder(cassette,.535,1.64,canMat,0,0,0)
  for(const y of [-.85,.85]){
    cylinder(cassette,.57,.10,black,0,y,0);cylinder(cassette,.52,.04,steel,0,y+Math.sign(y)*.057,0)
  }
  const supplySpindle=cylinder(cassette,.24,.16,black,0,.94,0)
  box(supplySpindle,.26,.024,.071,steel,0,.085,0)
  // Rangefinder windows, glass and optical baffles in the top casting.
  const finderGlass=alloy(0x233739,.52,.12)
  function finder(x:number,w:number,bright=false){
    windowPlate(body,w,.45,.048,.045,steel,x,1.105,.932)
    windowPlate(body,w-.055,.396,.043,.028,edge,x,1.105,.976)
    windowPlate(body,w-.095,.35,.022,.020,black,x,1.105,1.018)
    const pane=windowPlate(body,w-.15,.28,.016,.025,bright?alloy(0xe1dfcd,.55,.30):finderGlass,x,1.105,1.043)
    if(bright){for(let i=0;i<21;i++)box(body,.009,.25,.002,silver,x-(w-.18)/2+i*(w-.18)/20,1.105,1.078)}
    else {
      windowPlate(body,(w-.16)*.49,.18,.004,.018,alloy(0x526f70,.65,.16),x-.045,1.117,1.061)
      box(body,w-.22,.012,.005,edge,x,1.215,1.065)
    }
    if(!bright){
      const reflection=texture(128,64,c=>{
        const grad=c.createLinearGradient(0,0,110,64);grad.addColorStop(0,'#273b39');grad.addColorStop(.38,'#536f68');grad.addColorStop(.41,'#334a45');grad.addColorStop(.49,'#8c9e92');grad.addColorStop(.51,'#45564e');grad.addColorStop(1,'#202a27')
        c.fillStyle=grad;c.fillRect(0,0,128,64)
      })
      const surface=alloy(0xffffff,.48,.18);surface.map=reflection
      mesh(body,new T.PlaneGeometry(w-.155,.272),surface,x,1.105,1.079)
      windowPlate(body,(w-.16)*.42,.145,.004,.017,alloy(0x2b3936,.64,.16),x+.04,1.11,1.082)
    }
    return pane
  }
  finder(-1.06,.48);finder(.77,.63,true);const viewfinder=finder(2.25,.84)
  const finderFlash=windowPlate(body,.67,.265,.006,.015,new T.MeshBasicMaterial({color:0xffefbf,transparent:true,opacity:0,depthWrite:false}),2.25,1.105,1.109)
  viewfinder.name='rangefinder'
  windowPlate(body,.81,.47,.14,.10,black,-2.0,1.1,-1.025)
  windowPlate(body,.62,.32,.016,.07,finderGlass,-2.0,1.1,-1.052)
  label(body,'M3',.52,.33,-2.26,1.09,.994,'#303630','italic 100px Georgia')
  const badge=cylinder(body,.144,.039,alloy(0xa33722,.35,.27),-.35,1.06,1.005,true,48)
  label(badge,'Oa',.225,.147,0,.022,0,'#faf4db','italic bold 108px Georgia').rotation.x=-Math.PI/2
  for(const x of [-2.88,2.88])screw(body,x,.88,.872,.04)
  // Hot shoe and concentric, engraved controls.
  box(body,.89,.055,.69,blackSilk,0,1.473,-.12)
  box(body,.62,.065,.63,silver,0,1.495,-.12)
  for(const x of [-.36,.36]){box(body,.12,.13,.72,edge,x,1.54,-.12);box(body,.20,.043,.71,silver,x*.88,1.612,-.12)}
  screw(body,0,1.536,-.12,.053,false)
  function dial(x:number,z:number,r:number,y:number,h:number,mat:T.Material,nums:string[]){
    cylinder(body,r+.04,.043,blackSilk,x,y-h/2-.023,z);cylinder(body,r,h,mat,x,y,z)
    cylinder(body,r+.007,.021,blackSilk,x,y-h*.39,z)
    knurl(body,r,h*.79,Math.round(r*132),steel,x,y,z)
    cylinder(body,r*.93,.034,silver,x,y+h/2,z)
    const map=texture(512,512,c=>{
      c.fillStyle='#292c26';c.textAlign='center'
      for(let i=0;i<nums.length;i++){c.save();c.translate(256,256);c.rotate(TAU*i/nums.length);c.font='bold 38px Arial';c.fillText(nums[i],0,-156);c.fillRect(-2,-219,4,14);c.restore()}
    })
    const top=mesh(body,new T.PlaneGeometry(r*2,r*2),materialPrint(map),x,y+h/2+.018,z);top.rotation.x=-Math.PI/2
  }
  dial(-1.12,-.035,.38,1.57,.23,silver,['1','2','4','8','15','30','60','125','250','500','1000'])
  dial(2.38,.0,.41,1.58,.25,silver,['•','R','•','R'])
  box(body,.55,.05,.12,edge,2.38,1.733,0)
  cylinder(body,.386,.11,steel,-2.37,1.50,.05);cylinder(body,.34,.18,silver,-2.37,1.62,.05)
  const lever=new T.Group();body.add(lever);lever.position.set(-2.37,1.673,.05)
  const leverShape=new T.Shape();leverShape.moveTo(.18,0);leverShape.quadraticCurveTo(.15,.21,-.16,.19)
  leverShape.lineTo(-.58,.18);leverShape.lineTo(-.95,.42);leverShape.quadraticCurveTo(-1.08,.46,-1.14,.31);leverShape.lineTo(-1.13,.22);leverShape.lineTo(-.62,-.12);leverShape.lineTo(-.14,-.19);leverShape.quadraticCurveTo(.17,-.20,.18,0)
  const arm=mesh(lever,extrusion(leverShape,.075,.034),silver);arm.rotation.x=-Math.PI/2
  const grip=windowPlate(lever,.42,.22,.092,.085,blackSilk,-.955,.009,-.29,.021);grip.rotation.set(-Math.PI/2,0,-.53)
  const shutter=new T.Group();body.add(shutter);shutter.position.set(-2.37,1.78,.05)
  cylinder(shutter,.245,.08,edge,0,0,0);knurl(shutter,.244,.055,52,steel,0,0,0)
  cylinder(shutter,.19,.054,blackSilk,0,.044,0);cylinder(shutter,.157,.035,silver,0,.075,0);cylinder(shutter,.045,.005,black,0,.095,0)
  const engraving=label(body,'Optical Archive',1.22,.34,1.26,1.473,-.10,'#42433b','italic bold 85px Georgia');engraving.rotation.x=-Math.PI/2
  const serial=label(body,'No.  703  146',.9,.13,1.26,1.474,.18,'#4a4c43','66px monospace');serial.rotation.x=-Math.PI/2
  for(const [x,z] of [[-2.85,-.45],[2.84,.46],[-.60,.56],[.55,-.60]])screw(body,x,1.455,z,.05,false)
  // Interchangeable mount and turned aluminium lens barrel.
  const optics=new T.Group();body.add(optics);optics.position.set(.13,-.19,.88)
  cylinder(optics,1.17,.16,black,0,0,.0,true)
  cylinder(optics,1.13,.095,edge,0,0,.10,true)
  cylinder(optics,1.07,.18,silver,0,0,.22,true);knurl(optics,1.068,.11,126,steel,0,0,.22,true)
  cylinder(optics,.99,.28,blackSilk,0,0,.43,true)
  cylinder(optics,1.036,.23,black,0,0,.62,true);knurl(optics,1.038,.214,112,blackSilk,0,0,.62,true,true)
  for(const z of [.34,.76,.82])ring(optics,1.008,.019,edge,0,0,z)
  cylinder(optics,.975,.23,blackSilk,0,0,.86,true)
  cylinder(optics,1.005,.125,black,0,0,1.005,true);knurl(optics,1.005,.115,128,blackSilk,0,0,1.005,true)
  // A bored front ring leaves the iris and optical elements physically visible.
  annular(optics,1.018,.70,.105,black,0,0,1.071)
  ring(optics,1.014,.022,edge,0,0,1.174)
  ring(optics,.963,.012,blackSilk,0,0,1.182);ring(optics,.709,.021,steel,0,0,1.17)
  const band=texture(2048,128,c=>{
    c.fillStyle='#30322d';c.fillRect(0,0,2048,128);c.font='bold 43px Arial';c.textAlign='center'
    const nums=['∞','20','10','7','5','3','2','1.5','1.2','1','0.8','0.7']
    nums.forEach((n,i)=>{const x=(i+.5)*2048/nums.length;c.fillStyle='#ecdfb9';c.fillText(n,x,48);c.fillRect(x-1,58,3,18);c.fillStyle='#e7a157';c.font='31px Arial';c.fillText(['ft','60','30','20','15','10','7','5','4','3.5','3','2.3'][i],x,111);c.font='bold 43px Arial'})
  })
  const focMat=alloy(0xffffff,.42,.39);focMat.map=band
  mesh(optics,new T.CylinderGeometry(.984,.984,.208,128,1,true),focMat,0,0,.88).rotation.x=Math.PI/2
  const ringPrint=texture(1024,1024,c=>{
    function arc(str:string,angle:number,r:number,font:string,space:number){
      c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e8e6d8'
      Array.from(str).forEach((ch,i)=>{const a=angle+(i-(str.length-1)/2)*space;c.save();c.translate(512+Math.sin(a)*r,512-Math.cos(a)*r);c.rotate(a);c.fillText(ch,0,0);c.restore()})
    }
    arc('SUMMICRON',-.58,424,'500 46px Arial',.092);arc('1:2 / 50',.80,424,'500 43px Arial',.088)
    arc('E. LEITZ WETZLAR',Math.PI,427,'38px Arial',.073)
  })
  mesh(optics,new T.PlaneGeometry(2.02,2.02),materialPrint(ringPrint),0,0,1.189)
  // Dark concave glass, movable diaphragm blades, and angle-dependent coating reflections.
  cylinder(optics,.704,.016,recess,0,0,1.08,true)
  const bladeSegments=9
  const blades:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
  for(let i=0;i<9;i++){
    const geo=new T.BufferGeometry(),indices:number[]=[]
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array((bladeSegments+1)*6),3))
    for(let j=0;j<bladeSegments;j++){const n=j*2;indices.push(n,n+2,n+1,n+1,n+2,n+3)}
    geo.setIndex(indices)
    const blade=new T.Mesh(geo,alloy(i%2?0x383739:0x3e3d3e,.68,.35))
    blade.material.side=T.DoubleSide;blade.position.z=1.093
    optics.add(blade);blades.push(blade)
  }
  let lastIris=-1
  function setIris(radius:number) {
    if(Math.abs(radius-lastIris)<.0001)return
    lastIris=radius
    for(let i=0;i<9;i++){
      const geo=blades[i].geometry,attr=geo.getAttribute('position') as T.BufferAttribute
      for(let j=0;j<=bladeSegments;j++){
        const f=j/bladeSegments,r=radius+(.706-radius)*f
        for(let k=0;k<2;k++){
          const a=(i+k)*TAU/9+f*(1-f*.38)*(1.43-radius)
          attr.setXYZ(2*j+k,Math.cos(a)*r,Math.sin(a)*r,.0015*k+.006*f)
        }
      }
      attr.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()
    }
  }
  setIris(.43)
  const coating=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 pos;varying vec2 viewTilt;void main(){
      pos=vec2(position.x,-position.z)/.698;
      vec3 eye=normalize((inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position);
      viewTilt=vec2(eye.x,-eye.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 pos;varying vec2 viewTilt;
    float softbox(vec2 q,vec2 size,float fade){vec2 d=abs(q)-size;return 1.-smoothstep(-fade,fade,max(d.x,d.y));}
    void main(){vec2 p=pos;float r=length(p);
      vec2 q=p+viewTilt*.42;
      float top=smoothstep(-.3,.8,p.y);
      vec3 col=mix(vec3(.024,.045,.049),vec3(.105,.069,.145),top);
      col*=.44+.56*smoothstep(.38,.91,r);
      float zone=length(p+viewTilt*.15);
      float violet=exp(-pow((zone-.79)/.13,2.))*smoothstep(-.42,.42,p.y-p.x);
      float teal=exp(-pow((zone-.83)/.095,2.))*smoothstep(-.2,.8,p.x-p.y);
      col+=violet*vec3(.12,.040,.17)+teal*vec3(.012,.15,.124);
      vec2 l=q-vec2(-.29,.45);l=mat2(.96,-.28,.28,.96)*l;l.y+=l.x*l.x*.59;
      float a=softbox(l,vec2(.246,.045),.038);
      float b=softbox(l+vec2(.095,.125),vec2(.094,.023),.016);
      float c=exp(-dot((q-vec2(.31,-.30))/vec2(.104,.056),(q-vec2(.31,-.30))/vec2(.104,.056)));
      col+=a*vec3(.53,.44,.48)+b*vec3(.23,.33,.38)+c*vec3(.055,.30,.23);
      float rings=(.5+.5*cos(zone*110.))*smoothstep(.82,1.,r);
      col+=rings*vec3(.016,.022,.021);
      float inner=length((p-vec2(-.035,.022)+viewTilt*.10)*vec2(1.,1.04));
      col+=exp(-pow((inner-.61)/.012,2.))*vec3(.025,.030,.035);
      col+=exp(-pow((inner-.48)/.025,2.))*vec3(.012,.014,.020);
      col+=exp(-pow((inner-.90)/.021,2.))*vec3(.035,.020,.029);
      col*=.78+.22*smoothstep(.44,.63,inner);
      gl_FragColor=vec4(col,.61+.31*max(a,r*.9));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const profile:T.Vector2[]=[]
  for(let j=0;j<=40;j++){const rr=.698*j/40;profile.push(new T.Vector2(rr,.116*(1-(rr/.698)**2)))}
  const lens=mesh(optics,new T.LatheGeometry(profile,128),coating,0,0,1.119);lens.rotation.x=Math.PI/2;lens.renderOrder=3
  ring(optics,.64,.006,alloy(0x3b5552,.9,.21),0,0,1.143)
  const red=alloy(0xb6371e,.42,.29);cylinder(optics,.046,.028,red,-.79,.72,.28,true)
  // The exterior mounting screws tie the transparent front to the chassis.
  for(const x of [-2.89,2.89])for(const y of [-1.06,.64])screw(body,x,y,.852,.052)
  return {body,gears,takeup,cassette,filmTex,lever,shutter,setIris,supplySpindle,curtainA,curtainB,finderFlash,shellParts}
}
export type CameraModel=ReturnType<typeof makeCamera>
