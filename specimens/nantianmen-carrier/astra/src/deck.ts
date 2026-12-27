import * as T from 'three'

type Mood = 'terminator' | 'aurora' | 'combat'
type Point = [number, number, number]
type Paint = number | T.Color
const PI = Math.PI
const V = T.Vector3
const { sin, cos, min, max } = Math
const sat = (v:number) => Math.min(1, Math.max(0, v))
function ease(t:number) { t = sat(t); return t*t*(3 - 2*t) }
const ink = 0x121d28, carbon = 0x273440, graphite = 0x46525e, slate = 0x677380, silver = 0xa2adb7, pearl = 0xd5d9d9, brass = 0xf6af45
function lit(hex:number, power=1) { return new T.Color(hex).multiplyScalar(power) }
const ice = lit(0x82e6ff, 2.8), ember = lit(0xff9a35, 3.2), lamp = lit(0xffe6bf, 2.3), hot = lit(0xff3420, 3)
const cache = new Map<number,T.Color>()
const opaque = new T.MeshStandardMaterial({side:T.DoubleSide, vertexColors:true, roughness:0.43, metalness:0.49})
const ceramic = new T.MeshStandardMaterial({side:T.DoubleSide, vertexColors:true, roughness:0.33, metalness:0.41})
const glass = new T.MeshStandardMaterial({side:T.DoubleSide, vertexColors:true, roughness:0.235, metalness:0.75, emissive:0x072331, emissiveIntensity:.74, envMapIntensity:.35})
const luminous = new T.MeshBasicMaterial({side:T.DoubleSide, vertexColors:true})

/** Flat-shaded panels and machined details, batched by finish. */
class Parts {
  pos:number[]=[]
  rgb:number[]=[]
  tri(a:Point,b:Point,c:Point,color:Paint) {
    let v:T.Color
    if (typeof color==='number') {
      if (!cache.has(color)) cache.set(color,new T.Color(color))
      v=cache.get(color)!
    } else v=color
    this.pos.push(...a,...b,...c)
    for (let i=0;i<3;i++) this.rgb.push(v.r,v.g,v.b)
  }
  quad(a:Point,b:Point,c:Point,d:Point,color:Paint) {
    this.tri(a,b,c,color)
    this.tri(a,c,d,color)
  }
  panel(points:Point[],color:Paint) {
    for(let i=1;i<points.length-1;i++) this.tri(points[0],points[i],points[i+1],color)
  }
  // Loft two arbitrary cross-sections
  span(a:Point[],b:Point[],color:Paint,closed=true) {
    const n=a.length
    for(let i=0;i<(closed?n:n-1);i++) this.quad(a[i],a[(i+1)%n],b[(i+1)%n],b[i],color)
  }
  block(x:number,y:number,z:number,w:number,h:number,l:number,c:Paint) {
    const u=w*.5, v=h*.5
    const end=(p:number):Point[]=>[[x-u,y-v,p],[x-u,y+v,p],[x+u,y+v,p],[x+u,y-v,p]]
    const a=end(z-l*.5), b=end(z+l*.5)
    this.span(a,b,c); this.panel(a,c);this.panel(b,c)
  }
  prism(points:[number,number][],z0:number,z1:number,c:Paint) {
    const a=points.map(([x,y]):Point=>[x,y,z0])
    const b=points.map(([x,y]):Point=>[x,y,z1])
    this.span(a,b,c);this.panel(a,c);this.panel(b,c)
  }
  stripe(x:number,y:number,z:number,w:number,l:number,c:Paint) {
    this.quad([x-w*.5,y,z-l*.5],[x+w*.5,y,z-l*.5],[x+w*.5,y,z+l*.5],[x-w*.5,y,z+l*.5],c)
  }
  finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    geo.computeVertexNormals()
    this.pos=[];this.rgb=[]
    return geo
  }
  attach(parent:T.Object3D, mat:T.Material=opaque) {
    const mesh=new T.Mesh(this.finish(),mat)
    mesh.castShadow=mesh.receiveShadow=mat!==luminous
    parent.add(mesh)
    return mesh
  }
}

function paintTexture(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void,color=true){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  paint(c.getContext('2d')!)
  const tex=new T.CanvasTexture(c)
  if(color) tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=16
  return tex
}

function deckSkin(){
  const tex=paintTexture(1536,4096,c=>{
    let seed=77261
    const r=()=> {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296 }
    const rect=(x:number,y:number,w:number,h:number,f:string)=>{c.fillStyle=f;c.fillRect(x,y,w,h)}
    rect(0,0,1536,4096,'#1c2832')
    const line=(x:number,y:number,u:number,v:number,t:number,color:string)=>{
      c.lineWidth=t;c.strokeStyle=color
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    }
    for(let j=0;j<32;j++)for(let i=0;i<16;i++){
      const x=i*96,y=j*128,k=65+Math.round(r()*12)
      rect(x+1.5,y+1.5,94,126,`rgb(${k},${k+9},${k+19})`)
      rect(x+2,y+2,91,1,'#858d98')
      if(i%3===0) {
        rect(x+9,y+8,78,3,'#2c343f')
        rect(x+70,y+114,17,5,'#a5acac')
        if(r()>.3)for(let s=0;s<8;s++)rect(x+12,y+91+s*3,20,1.8,'#202833')
      }
      for(let u=0;u<4;u++){
        const a=x+6+84*(u%2), b=y+6+116*(u>>1)
        rect(a-1.6,b-1.6,3.2,3.2,'#303944')
      }
    }
    for(let i=0;i<3600;i++){
      rect(r()*1536,r()*4096,r()*4,r()*120,`rgba(5,15,20,${r()*.12})`)
    }
    const sand='#eeb459', warmwhite='#dbdfda'
    c.save();c.translate(768,0)
    for(const s of [-1,1]){
      const x=s*302
      for(let j=0;j<62;j++) rect(x-3,6+j*66,6,30,warmwhite)
      for(let j=0;j<15;j++){
        const y=135+j*260
        rect(x-230,y,460,2,'rgba(9,17,25,.6)')
        for(const z of [-1,1]){
          rect(x+z*213,y+9,4,36,warmwhite)
          rect(x+z*213,y+9,z*-14,4,warmwhite)
          rect(x+z*213,y-9,4,-36,warmwhite)
          rect(x+z*213,y-9,z*-14,4,warmwhite)
        }
      }
      for(let i=0;i<3;i++){
        const k=s*(590+i*11)
        rect(k,0, i===1?2:6,4096,i===1?sand:warmwhite)
      }
      for(let j=0;j<40;j++) {
        const y=j*103+25
        for(let i=0;i<5;i++) rect(s*633,y+i*7,s*(i===0?36:14),3,'#bfc9c9')
        rect(s*20,y+11,s*12,32,'#252d34')
        rect(s*14,y,s*4,102,sand)
      }
      for(let j=0;j<3;j++){
        const y=3840-1250*j
        for(let i=0;i<4;i++){
          for(const d of [1,-1]) line(x+24*d,y-i*37-30,x+54*d,y-i*37-56,11,sand)
        }
      }
      rect(x-78,3452,156,217,'#333f4c')
      c.textAlign='center'
      c.font='900 109px Helvetica, Arial'
      c.fillStyle=warmwhite
      c.fillText(s<0?'01':'02',x,3620,130)
      c.font='bold 17px monospace';c.fillText('LN  //  CAT',x,3511)
      rect(x-84,3578,168,4,'#333f4c')
      for(let i=0;i<7;i++){
        c.save();c.translate(s*674,520+i*533); c.rotate(-s*PI/2)
        c.font='bold 28px sans-serif';c.fillStyle='#ffcb65'
        c.fillText('禁止跨越  /  KEEP CLEAR',0,0)
        c.restore()
      }
      for(const d of [1,-1]) {
        for(let i=0;i<420;i++){
          rect(x+d*(127+r()*37),r()*4096,r()*1.7,r()*370,`rgba(7,15,20,${r()*.14})`)
        }
      }
    }
    c.restore()
    const pix=c.getImageData(0,0,1536,4096)
    for(let j=0;j<pix.data.length;j+=4){
      const k=(r()-.5)*17
      for(let s=0;s<3;s++)pix.data[j+s]+=k
    }
    c.putImageData(pix,0,0)
  })
  const spill=paintTexture(512,1024,c=>{
    c.fillStyle='#000';c.fillRect(0,0,512,1024)
    c.globalCompositeOperation='lighter'
    for(const s of [-1,1]){
      const x=256+s*101
      const trace=(x:number,r:number,col:string)=>{
        const grad=c.createLinearGradient(x-r,0,x+r,0)
        grad.addColorStop(0,'black')
        grad.addColorStop(.5,col)
        grad.addColorStop(1,'black')
        c.fillStyle=grad;c.fillRect(x-r,0,2*r,1024)
      }
      for(const d of [-1,1]){
        trace(x+d*30,42,'#102937'); trace(x+d*30,12,'#07536f')
      }
      trace(256+s*211,57,'#6c2e0b')
    }
  })
  return new T.MeshStandardMaterial({map:tex,roughness:.51,metalness:.41,bumpMap:tex,bumpScale:.025,
    emissiveMap:spill,emissive:0xffffff,emissiveIntensity:.79})
}

// A graphite chine runs under each ceramic lamina of the unmanned airframe.
function buildFighter(){
  const body=new Parts(), canopy=new Parts(), light=new Parts()
  type Section = [number,number,number,number]
  // nose to tail: station, half beam, shoulder height, crown
  const stations:Section[]=[
    [13,.055,.03,.05],[9.1,.9,.09,.56],[5,1.6,.21,1.18],[1.8,2.4,.28,1.52],
    [-1.4,3.18,.32,1.34],[-5.7,3.3,.22,1.18],[-9.2,2.91,.01,.89],[-10.7,2.65,-.03,.59]
  ]
  for (const s of [-1,1]) {
    const section=([z,w,y,v]:Section):Point[]=>[
      [0,v,z],[s*w*.49,v*.78+y*.22,z],[s*w*.79,v*.31+y*.69,z],[s*w,y,z],
      [s*w*.81,y-v*.55,z],[s*w*.45,y-v*.76,z],[0,y-v*.64,z]
    ]
    for(let i=1;i<stations.length;i++){
      const a=section(stations[i-1]),b=section(stations[i])
      const colors=[i<2?graphite:slate,i===1?graphite:pearl,i===1?ink:silver,carbon,graphite,slate]
      for(let j=0;j<6;j++) body.quad(a[j],b[j],b[j+1],a[j+1],colors[j])
      if(i===stations.length-1) body.panel(b,carbon)
    }
    // Chined cranked-delta wing with a forward swept outboard edge.
    const wing=(x:number,z0:number,z1:number,y:number,h:number):Point[]=>[
      [x*s,y,z0],[x*s,y+h*.68,z0+(z1-z0)*.09],[x*s,y+h,z0+(z1-z0)*.42],
      [x*s,y+.025,z1],[x*s,y-h*.33,z1+(z0-z1)*.34],[x*s,y-h*.32,z0+(z1-z0)*.09]]
    const sections=[wing(1.33,6.1,-9.6,.14,.74),wing(3.9,.26,-8.7,.1,.4),
      wing(8.9,-4.76,-7.2,.19,.16),wing(9.68,-4.2,-6.8,.33,.15)]
    for(let i=1;i<sections.length;i++) {
      const a=sections[i-1],b=sections[i]
      const colors=[ink,i===3?graphite:pearl,i===3?ink:silver,graphite,slate,carbon]
      for(let j=0;j<6;j++)body.quad(a[j],b[j],b[(j+1)%6],a[(j+1)%6],colors[j])
    }
    body.panel(sections[3],carbon)
    const p=(x:number,y:number,z:number):Point=>[s*x,y,z]
    body.quad(p(4.05,.433,-.84),p(8.89,.313,-4.99),p(8.9,.333,-5.27),p(4.05,.47,-1.23),graphite)
    body.quad(p(4.025,.478,-1.5),p(8.9,.334,-5.39),p(8.9,.339,-5.49),p(4.025,.495,-1.65),brass)
    for(let i=0;i<5;i++){
      const x=4.2+i*.4,y=.506-i*.019
      body.quad(p(x,y,-3.3),p(x+.14,y-.005,-3.44),p(x+.14,y+.009,-3.74),p(x,y+.017,-3.6),graphite)
    }
    body.quad(p(4.01,.26,-6.91),p(8.92,.261,-6.7),p(8.92,.224,-7.2),p(4.01,.14,-8.7),carbon)
    body.quad(p(4.22,.24,-7.29),p(7,.246,-6.98),p(6.99,.23,-7.18),p(4.22,.226,-7.45),silver)
    // Canted trapezoidal tail planes and rudder inlays
    const fin=(d:number):Point[]=>[p(2.48+d,.67,-4.67),p(4.54+d,4.14,-8.76),p(4.58+d,4.14,-10.71),p(2.76+d,.51,-9.52)]
    const a=fin(.09),b=fin(-.09)
    body.panel(a,graphite);body.panel(b,slate);body.span(a,b,carbon)
    for(const d of [.104,-.104]) {
      body.quad(p(4.54+d,4.14,-8.77),p(4.58+d,4.14,-10.71),p(4.45+d,3.87,-10.62),p(4.38+d,3.87,-8.46),brass)
      body.quad(p(4.34+d,3.8,-10.52),p(4.28+d,3.7,-9.8),p(3.06+d,1.37,-8.73),p(3.11+d,1.3,-9.69),carbon)
    }
    // Side inlet and converging exhaust housings
    body.quad(p(1.13,.77,3.45),p(2.51,.49,1.26),p(2.38,-.47,.07),p(1.25,-.53,2.44),ink)
    body.tri(p(1.12,.8,3.58),p(2.59,.53,1.17),p(2.89,.67,-2.14),silver)
    body.quad(p(2.59,.53,1.17),p(2.89,.67,-2.14),p(3.01,-.4,-3.37),p(2.38,-.47,.07),slate)
    body.tri(p(2.31,.86,-3.02),p(3.52,.47,-1.82),p(3.13,.5,-7.73),carbon)
    body.tri(p(2.08,.88,-4.14),p(2.68,.7,-4.13),p(2.4,.78,-8.42),silver)
    const joint=(z:number,r:number):Point[]=>Array.from({length:14},(_,i)=>p(1.43+r*cos(i*PI/7),-.04+r*.82*sin(i*PI/7),z))
    const nozzle=[joint(-6.53,1.16),joint(-9.45,1.09),joint(-10.2,1.04),joint(-11.11,.8),joint(-11.08,.64)]
    for(let j=0;j<4;j++)body.span(nozzle[j],nozzle[j+1],[graphite,ink,slate,carbon][j])
    light.span(joint(-11.09,.655),joint(-11.16,.565),ice)
    light.panel(joint(-11.14,.55),lit(0x2184be))
    light.panel(joint(-11.2,.32),lamp)
    light.block(s*9.68,.365,-5.56,.078,.09,.97,s>0?hot:ice)
    light.block(s*4.55,4.15,-9.82,.11,.08,.28,hot)
    light.block(s*2.88,.645,-3.52,.065,.09,1.46,lit(0xacf7ff,1.6))
    // Flush servicing hatches and stencilled bars
    for(let i=0;i<6;i++)body.block(s*1.43,1.134-i*.006,-3.03-i*.29,.78,.06,.134,ink)
    for(let i=0;i<3;i++) body.block(s*3.47,.531,-2.36-i*.23,.37,.056,.084,graphite)
    body.tri(p(.8,.38,8.17),p(1.43,.39,4.49),p(1.94,.39,3.77),graphite)
    body.tri(p(1.24,.49,5.63),p(4.21,.38,3.82),p(1.35,.41,3.57),slate)
    body.tri(p(1.23,.521,5.68),p(4.24,.393,3.85),p(3.43,.426,3.89),silver)
    body.block(s*.65,-1.01,3.4,.15,.57,.45,ink)
  }
  // Low-observable tinted sensor canopy with a double metallic rim.
  const hoops=[
    [7.6,.035,.747,.806],[6.25,.586,.89,1.48],[4.92,.83,1.073,1.99],
    [3.49,.89,1.205,2.145],[1.13,.79,1.32,1.93],[.26,.58,1.35,1.64],[-.54,.12,1.35,1.43]
  ].map(([z,w,h,v])=>Array.from({length:11},(_,i):Point=>[w*cos(i*.1*PI),h+sin(i*.1*PI)*(v-h),z]))
  for(let i=1;i<hoops.length;i++) {
    const a=hoops[i-1],b=hoops[i]
    for(let n=0;n<10;n++){
      const color=n===2?0x39779a:n===7?0x7f989a:n===8||n===1?0x174263:0x102336
      ;(i<6?canopy:body).quad(a[n],a[n+1],b[n+1],b[n],i<6?color:graphite)
    }
    for(const n of [0,10]) {
      const [x,y,z]=a[n], [x1,y1,z1]=b[n]
      body.quad([x,y+.025,z],[x*1.19,y-.095,z],[x1*1.19,y1-.095,z1],[x1,y1+.025,z1],ink)
    }
  }
  for(let i=2;i<5;i++){
    const a=hoops[i-1],b=hoops[i]
    for(const j of [2,8]) {
      const [x,y,z]=a[j], [u,v,w]=b[j]
      light.quad([x*1.04,y+.041,z],[u*1.04,v+.043,w],[u*1.06,v+.005,w],[x*1.06,y+.005,z],i===3?lit(0x5ca7c4,1.07):lit(0x345f78,.95))
    }
  }
  for(const i of [1,4]) {
    const a=hoops[i].map(([x,y,z]):Point=>[x*1.015,y+.036,z])
    body.span(a,a.map(([x,y,z]):Point=>[x,y,z-.126]),graphite,false)
  }
  body.tri([-.47,1.37,-1.44],[.47,1.37,-1.44],[0,1.13,-6.43],carbon)
  light.stripe(0,1.325,-2.91,.11,.83,lamp)
  return [body.finish(),canopy.finish(),light.finish()]
}

function makeHangar(parent:T.Group) {
  const lower=new T.Group(), upper=new T.Group()
  lower.name='Hangar / lower service level';upper.name='Twin linear catapults'
  parent.add(lower,upper)
  const base=new Parts(), ribs=new Parts(), warm=new Parts(), cold=new Parts(), beacons=new Parts()
  const floor=new T.Mesh(new T.PlaneGeometry(56,153),deckSkin())
  floor.rotation.x=-PI/2;floor.position.set(0,7,23.5);floor.receiveShadow=true
  upper.add(floor)
  base.block(0,5.93,23.5,55.8,2,152.9,carbon)
  base.block(0,4.87,23.5,51,.24,152.9,ink)
  ribs.block(0,-10.13,23.5,55.8,1.9,152.9,carbon)
  ribs.block(0,-9.12,23.5,52,.2,152.9,graphite)
  const doors:T.Group[]=[]
  const points:number[]=[],colors:number[]=[]
  function lantern(x:number,y:number,z:number,color:T.Color){
    points.push(x,y,z);colors.push(color.r,color.g,color.b)
  }
  const lampAmber=lit(0xff9644,.63), lampCyan=lit(0x54d8ff,.68)
  const haloGeo=new T.BufferGeometry()
  const haloMat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false,
    uniforms:{power:{value:1}},
    vertexShader:`
      varying vec3 vColor;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(4500./max(1.,-mv.z),3.,190.);
        vColor=color;
      }`,
    fragmentShader:`
      uniform float power;
      varying vec3 vColor;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=dot(p,p);
        float a=.16*exp(-16.*d)+1.2*exp(-d*132.)+2.6*exp(-d*1720.);
        gl_FragColor=vec4(power*a*vColor,1.);
      }`
  })
  const halo=new T.Points(haloGeo,haloMat)
  upper.add(halo)
  halo.renderOrder=5
  for(const s of [-1,1]){
    const x=s*11
    // Recessed lower hangar runners, gantry rails, tie-down recesses
    for(const d of [-1,1]){
      ribs.block(x+d*5.2,-8.93,23.5,.87,.19,152,ink)
      warm.block(x+d*5.2,-8.815,23.5,.27,.11,152,d===s?ember:ice)
      base.block(x+d*5.2,4.51,23.5,.78,.59,152,graphite)
      cold.block(x+d*5.2,4.17,23.5,.35,.15,152,lamp)
    }
    for(let i=0;i<5;i++){
      const z=24+i*29-58
      ribs.block(x,-8.986,z,8.9,.13,23.2,slate)
      for(const d of [-1,1]){
        ribs.block(x+d*3.93,-8.9,z,.15,.13,22,brass)
        ribs.block(x+d*2.35,-8.31,z,.73,1.22,8,ink)
      }
    }
    const railWall=(q:[number,number][],z0:number,z1:number,m:Paint,p=base)=>p.prism(q.map(([a,b])=>[a*s,b]),z0,z1,m)
    railWall([[24,7],[25.7,12.9],[27.87,15],[27.87,4.85],[25,4.85]],-52.9,99.9,ink)
    railWall([[25,-8.97],[27.85,-8.97],[27.85,-5.7],[26.1,-5.7]],-52.9,99.9,graphite,ribs)
    for(let i=0;i<12;i++){
      const z=-46.5+i*12.7
      railWall([[24.91,8.6],[23.25,8.6],[23.25,12.2],[24.6,13.97],[27.83,13.97],[27.83,8.6]],z-6.15,z+6.15,i%3===0?graphite:carbon)
      railWall([[24,13.24],[24.9,14.55],[27.9,14.55],[27.9,13.09]],z-6,z+6,slate)
      base.block(s*23.17,10.45,z,.3,1.45,11.8,ink)
      base.block(s*22.87,9.5,z,.86,.37,11.84,graphite)
      base.block(s*23.02,11.43,z,.86,.34,11.84,slate)
      base.block(s*23.41,12.22,z,.83,1.06,10.92,graphite)
      cold.block(s*22.61,11.256,z,.14,.123,7.89,i>6?lamp:ice)
      cold.block(s*24.48,14.482,z,.29,.12,7.65,i%3===0?ember:ice)
      cold.block(s*23.17,9.1,z,.23,.22,10.4,lit(0xff9337,1.42))
      for(let j=0;j<9;j++){
        const zz=z-4.4+j*1.1
        if(j===1||j===4||j===7)lantern(s*22.87,10.36,zz,lampAmber)
        if((j+2*i)%5!==0)cold.block(s*23,10.37,zz,.13,.51,.932,j%3===0?lit(0xff9446,1.5):lit(0xffca80,1.37))
        base.block(s*23.29,12.11,zz,.98,.46,.38,j<3?carbon:slate)
      }
      // Pavement edge setback, transverse armored ribs, two-color route beacons
      railWall([[22.7,7],[22.08,8.83],[22.08,12.69],[24.37,15.77],[27.96,15.77],[27.96,7]],z-6.27,z-4.86,ink)
      railWall([[22.6,7],[21.92,8.83],[21.92,12.81],[24.2,15.92],[27.96,15.92],[27.96,7]],z-6,z-5.22,slate)
      railWall([[21.82,10.1],[21.82,12.88],[24.3,15.99],[24.7,15.99],[22.14,12.46],[22.14,10.1]],z-5.84,z-5.42,graphite)
      cold.block(s*21.84,10.92,z-5.65,.24,1.62,.21,ice)
      lantern(s*21.61,10.92,z-5.65,lampCyan)
      lantern(s*24.95,16.54,z-5.62,lampAmber)
      for(let j=0;j<4;j++) {
        const a=z-4.1+j*2.15
        base.block(s*22.81,10.36,a,.21,.65,.082,carbon)
        base.block(s*22.81,10.37,a,.21,.065,2.1,graphite)
        base.block(s*22.98,12.85,a,.61,.09,.43,silver)
        base.block(s*22.84,8.35,a,.67,1.23,1.95,carbon)
        base.block(s*22.5,8.61,a,.17,.22,1.85,slate)
      }
      base.block(s*24.95,15.95,z-5.62,1.05,.51,.84,ink)
      beacons.block(s*24.95,16.3,z-5.62,.53,.27,.51,i%4===0?hot:ember)
      // Split-level service bay with open gantries and hoists
      ribs.block(s*26.8,-1.62,z-5.5,2.1,14.6,1.58,carbon)
      ribs.block(s*25.55,-1.7,z-5.5,.8,11.82,.77,silver)
      warm.block(s*25.09,-1.98,z-5.5,.18,8.6,.38,ice)
      ribs.block(s*26.58,-7.33,z,2.24,2.67,12.5,slate)
      warm.block(s*25.39,-6.8,z,.41,.42,9.19,ember)
      ribs.block(s*26.39,3.54,z,2.54,1.22,12.4,graphite)
      warm.block(s*24.97,3.61,z,.44,.28,9.32,lamp)
      ribs.block(s*24.95,-5.85,z,.37,2.32,11.91,ink)
      warm.block(s*24.66,-5.79,z,.34,.27,10.01,ember)
    }
    for(let i=0;i<20;i++) {
      const z=-49+i*7.53
      for(const d of [-1,1]){
        const a=x+d*3.1
        lantern(a,7.33,z,lampCyan)
        base.block(a,7.046,z,1.28,.101,7.49,ink)
        for(const m of [-1,1]) {
          base.block(a+.531*m,7.142,z,.145,.16,7.38,m===d?slate:silver)
        }
        base.block(a,7.109,z,.696,.119,7.34,carbon)
        cold.block(a,7.184,z,.152,.036,7.34,lit(0x5bc5ff,1.54))
        for(let j=0;j<3;j++){
          const zz=z-2.5+j*2.5
          base.block(a+d*.902,7.086,zz,.571,.155,2.14,graphite)
          base.block(a+d*.902,7.168,zz,.432,.061,1.93,carbon)
          cold.block(a+d*.899,7.205,zz,.222,.064,1.48,(i>17&&j>1)?ember:ice)
          cold.block(s*21.16,7.085,zz,.169,.145,.638,i%2===0?lamp:ember)
          base.block(s*21.28,7.046,zz,.865,.086,1.24,ink)
        }
      }
      base.block(s*25.46,6.12,z,.18,.72,7.18,slate)
      cold.block(s*25.62,6.11,z,.27,.18,5.8,ice)
    }
    // Aft armored doors ride outboard on blind linear tracks.
    const door=new T.Group();doors.push(door);upper.add(door)
    const plate=new Parts(), inset=new Parts()
    for(let j=0;j<5;j++){
      const z=-46.62+j*12.67
      railWall([[7.4,17.09],[7.4,18.34],[9.4,19.37],[22.2,19.37],[27.82,16.68],[27.82,14.41],[25.4,14.41],[20.75,16.96]],z-6.28,z+6.28,carbon,plate)
      railWall([[8.1,18.73],[9.48,19.68],[21.83,19.68],[26.18,17.52],[23.5,17.52],[9.2,18.05]],z-5.78,z+5.78,j%2===0?slate:graphite,plate)
      plate.block(s*10.4,19.745,z,.34,.174,11.7,pearl)
      plate.block(s*18.72,19.706,z,4.3,.14,8.1,carbon)
      for(let i=0;i<10;i++)plate.block(s*18.75,19.799,z-3.52+i*.78,3.81,.116,.334,slate)
      plate.block(s*9.15,16.78,z,1.8,.89,12.22,ink)
      inset.block(s*8.46,16.19,z,.32,.32,9.5,lamp)
      inset.block(s*7.32,17.6,z,.17,.22,10.6,ice)
      for(let i=0;i<3;i++) {
        const a=z-1.6+i*1.18
        plate.quad([s*11.4,19.708,a],[s*14.23,19.708,a+1.23],[s*14.23,19.708,a+1.7],[s*11.4,19.708,a+.47],brass)
      }
    }
    plate.attach(door);inset.attach(door,luminous)
  }
  haloGeo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  haloGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  ribs.attach(lower);warm.attach(lower,luminous)
  base.attach(upper);cold.attach(upper,luminous)
  const beaconMat=luminous.clone()
  beacons.attach(upper,beaconMat)

  // Moving rail coils and the folding blast deflectors on separate pivots.
  const coils=new T.InstancedMesh(new T.BoxGeometry(.61,.15,1.49),new T.MeshBasicMaterial(),144)
  coils.frustumCulled=false
  upper.add(coils)
  const m=new T.Matrix4(), deflectors:T.Group[]=[]
  for(let k=0;k<2;k++){
    const s=2*k-1, def=new T.Group()
    def.position.set(s*11,7.25,k?28:46)
    upper.add(def);deflectors.push(def)
    const leaf=new Parts(), diodes=new Parts()
    for(let j=0;j<8;j++){
      const x=-5.25+1.5*j
      leaf.block(x,.03,2.51,1.469,.22,5.21,ink)
      leaf.block(x,.19,2.51,1.324,.16,4.82,graphite)
      for(let i=0;i<4;i++) leaf.block(x,.279,1.13+i*.83,1.19,.028,.48,carbon)
      leaf.block(x,.287,.52,1.3,.03,.19,brass)
      diodes.block(x,.271,4.76,.81,.045,.125,ember)
    }
    leaf.attach(def);diodes.attach(def,luminous)
    for(let i=0;i<36;i++)for(let d=0;d<2;d++){
      m.makeTranslation(s*11+(d*2-1)*3.1,7.21,19+2.25*i)
      coils.setMatrixAt(k*72+i*2+d,m)
    }
  }
  const glow=new T.Color(), fail=lit(0xff4323,2.1), dim=lit(0x45c0dc,.82), burn=lit(0xffc370,2.3)
  function animateBay(t:number, ex:number, lt:number, mood:Mood){
    // Separate the lower service tray ahead of the prow to expose the queued aircraft.
    lower.position.set(0,16*ex,72*ex)
    upper.position.y=32*ex
    haloMat.uniforms.power.value=lt>0&&lt<4?1.38:.79
    for(let k=0;k<2;k++){
      const door=doors[k], s=2*k-1
      const age=lt-1.8*k
      const active=age>0&&age<2.8
      door.position.set(s*ex*21,ex*10,0)
      deflectors[k].rotation.x=active?-1.02*ease(age*2.4)*ease((2.3-age)*1.6):0
      for(let i=0;i<36;i++){
        const a=i/35
        const phase=age-.69*a
        const v=active?ease(phase*6)*ease((1.2-phase)*3):0
        glow.copy(mood==='combat'?fail:dim).multiplyScalar(.7+.23*sin(t*4.8-a*11))
        if(active) glow.lerp(phase<.26?burn:ice,v).multiplyScalar(1+v*.75)
        for(let d=0;d<2;d++) coils.setColorAt(k*72+i*2+d,glow)
      }
    }
    if(coils.instanceColor)coils.instanceColor.needsUpdate=true
    beaconMat.color.set(mood==='combat'?0xff5533:0xfff9ee).multiplyScalar(.47+1.52*Math.pow(max(1e-5,cos(t*3.7)),12))
  }
  return animateBay
}

// Aerodynamic wake. The ribbon is rebuilt in view space, so it remains soft at
// grazing angles and its thickness is expressed in metres at every distance.
function makeWake(parent:T.Group) {
  const N=46
  const p=new Float32Array((N+1)*6)
  const tangent=new Float32Array((N+1)*6)
  const uv:number[]=[], indices:number[]=[]
  for(let i=0;i<=N;i++) {
    uv.push(0,i/N,1,i/N)
    const n=i*2
    if(i<N)indices.push(n,n+2,n+1,n+1,n+2,n+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('direction',new T.BufferAttribute(tangent,3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const density={value:.5}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{density},
    vertexShader:`
      attribute vec3 direction;
      varying vec2 vUv;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vec3 axis = mat3(modelViewMatrix)*direction;
        vec2 n = vec2(-axis.y,axis.x);
        n *= inversesqrt(max(1.e-5,dot(n,n)));
        mv.xy += n*(2.*uv.x-1.)*(.58+3.1*uv.y);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader:`
      uniform float density;
      varying vec2 vUv;
      void main(){
        float x = 2.*vUv.x-1.;
        float edge = exp(-4.3*x*x);
        float centre = exp(-31.*x*x);
        float y = vUv.y;
        float gain = density * (.61*edge+.41*centre)*(1.-y)*smoothstep(0.,.04,y);
        gl_FragColor = vec4(mix(vec3(.44,.67,.91),vec3(.94,.97,.99),centre),gain);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.renderOrder=3;parent.add(mesh)
  const v=new V()
  return function wake(intensity:number,sample:(fraction:number,out:T.Vector3)=>void){
    mesh.visible=intensity>.001
    if(!mesh.visible)return
    density.value=intensity
    for(let i=0;i<=N;i++){
      sample(i/N,v)
      const n=i*6
      v.toArray(p,n);v.toArray(p,n+3)
      if(i){
        for(let d=0;d<3;d++){
          const delta=p[n+d]-p[n+d-6]
          tangent[n-6+d]=tangent[n-3+d]=delta
          if(i===N)tangent[n+d]=tangent[n+d+3]=delta
        }
      }
    }
    geo.attributes.position.needsUpdate=geo.attributes.direction.needsUpdate=true
  }
}

function fleet(parent:T.Group,count:number) {
  const [shell,bubble,light]=buildFighter()
  function inst(geo:T.BufferGeometry, mat:T.Material, n=count) {
    const mesh=new T.InstancedMesh(geo,mat,n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=mat===ceramic
    parent.add(mesh)
    return mesh
  }
  const bodies=[inst(shell,ceramic),inst(bubble,glass),inst(light,luminous)]
  const decal=paintTexture(512,256,c=>{
    c.fillStyle='#192837';c.font='900 147px Helvetica, Arial';c.fillText('XN',28,166,260)
    c.fillRect(29,179,423,9)
    c.fillStyle='#393e45';c.font='bold 76px monospace';c.fillText('07',327,166)
    c.font='900 36px sans-serif';c.fillText('玄 女  /  A E R O S P A C E',29,238,420)
    c.fillStyle='#f9b743';c.fillRect(292,55,27,102)
  })
  const decalMat=new T.MeshBasicMaterial({map:decal,transparent:true,side:T.DoubleSide,depthWrite:false})
  decalMat.forceSinglePass=true
  const markings=inst(new T.PlaneGeometry(2.49,1.245),decalMat,2*count)
  const shadow=paintTexture(128,128,c=>{
    const g=c.createRadialGradient(64,64,5,64,64,64)
    g.addColorStop(0,'rgba(0,0,0,.91)'); g.addColorStop(.51,'rgba(0,0,0,.66)'); g.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const floorShadows=inst(new T.PlaneGeometry(21,27).rotateX(-PI*.5),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}),count-4)
  const plumeGeo=new T.CylinderGeometry(.66,.09,1,16,6,true)
  plumeGeo.rotateX(PI/2);plumeGeo.translate(0,0,-.5)
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      void main(){
        vec3 blue=vec3(.029,.55,1.82), gold=vec3(2.45,1.49,.25);
        float y=vUv.y;
        vec3 c=mix(blue,gold,smoothstep(.86,1.,y));
        gl_FragColor=vec4(c,y*y*(.91+.27*cos(29.*y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  mat.forceSinglePass=true
  const plumes=inst(plumeGeo,mat,12)
  const temp=new T.Object3D(), sub=new T.Object3D(), mtx=new T.Matrix4()
  const origin=new V()
  function place(id:number,p:T.Vector3,rot:T.Quaternion,scale:number,jet:number,shade:number){
    temp.position.copy(p)
    temp.quaternion.copy(rot)
    temp.scale.setScalar(scale)
    temp.updateMatrix()
    for(const mesh of bodies)mesh.setMatrixAt(id,temp.matrix)
    for(let k=0;k<2;k++){
      const s=2*k-1
      sub.position.set(s*5.61,.451,-4.41)
      sub.rotation.set(-PI*.5,.062*s,-.027*s,'ZXY')
      sub.scale.setScalar(1)
      sub.updateMatrix()
      markings.setMatrixAt(id*2+k,mtx.multiplyMatrices(temp.matrix,sub.matrix))
      if(id<6){
        sub.position.set(s*1.43,-.04,-11.05)
        sub.rotation.set(0,0,0)
        sub.scale.set(1,1,max(.001,jet))
        sub.updateMatrix()
        plumes.setMatrixAt(id*2+k,mtx.multiplyMatrices(temp.matrix,sub.matrix))
      }
    }
    if(id>=4){
      origin.copy(p);origin.y-=1.469
      mtx.makeScale(max(.001,shade),1,max(.001,shade))
      mtx.setPosition(origin);floorShadows.setMatrixAt(id-4,mtx)
    }
  }
  return {
    place,flush:()=>{for(const m of [...bodies,markings,floorShadows,plumes])m.instanceMatrix.needsUpdate=true}
  }
}

function vapor(parent:T.Group){
  const cloud=paintTexture(512,512,c=>{
    const g=c.createRadialGradient(256,256,0,256,256,256)
    for(const [t,a] of [[0,0],[.55,.01],[.645,.12],[.67,.9],[.678,.81],[.699,.36],[.8,.11],[1,0]]){
      g.addColorStop(t,`rgba(212,237,254,${a})`)
    }
    c.fillStyle=g;c.fillRect(0,0,512,512)
    let seed=44329
    for(let j=0;j<1500;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const a=.081*j,r=174+(seed/4294967296-.5)*18
      const x=256+r*cos(a),y=256+r*sin(a)
      const f=c.createRadialGradient(x,y,.1,x,y,9+(j%12))
      f.addColorStop(0,'rgba(238,249,255,.045)')
      f.addColorStop(1,'rgba(214,244,255,0)')
      c.fillStyle=f;c.fillRect(x-22,y-22,44,44)
    }
  })
  const mat=new T.MeshBasicMaterial({map:cloud,side:T.DoubleSide,transparent:true,depthWrite:false})
  mat.forceSinglePass=true
  const ring=new T.Mesh(new T.PlaneGeometry(1,1),mat)
  parent.add(ring)
  return (age:number, x:number,y:number) => {
    ring.visible=age>0&&age<1.6
    ring.position.set(x,y+7+age*10,142+age*26)
    ring.rotation.set(-.37,.1,0)
    ring.scale.setScalar(14+age*83)
    mat.opacity=.65*ease(age*7)*ease((1.6-age)*.79)
  }
}

export function makeDeck(parent:T.Group){
  const bay=makeHangar(parent)
  const squadron=fleet(parent,21)
  const wakes=Array.from({length:12},()=>makeWake(parent))
  const rings=[vapor(parent),vapor(parent)]
  const forward=new V(0,0,1), p=new V(), fwd=new V(), q=new T.Quaternion(), roll=new T.Quaternion()
  const offset=new V(), side=new V(), base=new V(), id=new T.Quaternion()
  const ctl=new T.Euler(0,0,0,'YXZ')
  function escort(index:number,t:number,ex:number,out:T.Vector3,rot:T.Quaternion) {
    const left=index<2, wing=index%2
    const a=left?3.67-.073*t:.79+.071*t
    const b=a+(left?.47:-.30)*wing
    const radius=136+wing*22
    const z=(left?10:62)+(left?164:182)*sin(b)
    const clearance=left?63:52+38*ease((45-z)*.012)-10*ease((z-65)*.008)
    const altitude=clearance+sin(b*2+(left?1.4:.4))*11+wing*(left?31:7)+20*ease((z-184)/54)
    const clear=ease((ex-.055)/.75)
    out.set((left?-139+68*ease((z+35)/165):184)+radius*cos(b)+(left?-1:1)*950*clear,altitude+175*clear,z)
    const yaw=Math.atan2(-radius*sin(b)*(left?-1:1),(left?164:182)*cos(b)*(left?-1:1))
    ctl.set(.044*sin(2*b),yaw,(left?1:-1)*(.36+.22*sin(1.7*b)+.1*wing))
    rot.setFromEuler(ctl)
  }
  // Constant acceleration along each launch track, tangent-continuous climb
  // beyond the prow, then an outward break into the high altitude formation.
  function fly(index:number,age:number,y:number,out:T.Vector3,rot:T.Quaternion) {
    const s=2*index-1, r=max(0,age-.57)
    const d=r<1.18?79*r*r:110.0+186.44*(r-1.18)
    const climb=max(0,d-38-index*18)
    const turn=max(0,climb-46)
    const bend=min(1.5,turn*.003)
    const slope=.58*(1-Math.exp(-climb*.012))
    out.set(s*(11+turn*turn*.00138),y+.58*(climb-83.3333*(1-Math.exp(-climb*.012))),(index?43:61)+d)
    fwd.set(s*bend,slope,1).normalize()
    rot.setFromUnitVectors(forward,fwd)
    roll.setFromAxisAngle(forward,s*.98*ease(climb*.0057))
    rot.multiply(roll)
  }
  const tmpQ=new T.Quaternion()
  return function updateDeck(t:number,ex:number,launchTime:number,mood:Mood){
    bay(t,ex,launchTime,mood)
    const height=8.53+ex*32
    const visibility=1-ease((ex-.6)/.18)
    for(let i=0;i<4;i++){
      escort(i,t,ex,p,q)
      squadron.place(i,p,q,max(.0001,1.11*visibility),4.7+sin(t*12+i)*.51,0)
      for(let j=0;j<2;j++){
        const s=j*2-1
        wakes[i*2+j](visibility*(mood==='terminator'?.84:.57),(a,out)=>{
          escort(i,t-(i<2?5.3:8.4)*a,ex-.14*a,out,tmpQ)
          offset.set(s*9.81,.27,-6.8).applyQuaternion(tmpQ)
          out.add(offset)
          out.z-=(i<2?222:186)*a
          out.y+=sin(a*5+i)*a*5
          if(i>=2)out.x+=100*a*a
        })
      }
    }
    for(let i=0;i<2;i++){
      const age=launchTime-1.8*i
      fly(i,age,height,p,q)
      const exhaust=ease((age-.05)*2.1)*ease((age-.04)*4)
      if(age<3.96){
        squadron.place(i+4,p,q,1,exhaust*(15.9+1.91*cos(t*18)),1-ease((age-1.22)*6))
      } else {
        // The vacant slot under the armored aft doors receives a reserve aircraft.
        const level=ease((age-3.96)*1.02)
        base.set(22*i-11,height-5*(1-level),-36)
        squadron.place(i+4,base,id,1,0,level)
      }
      rings[i](age-1.56,22*i-11,height)
      for(let j=0;j<2;j++){
        const s=j*2-1
        wakes[8+i*2+j](.9*ease((age-1.37)*3)*ease((3.96-age)*.98),(a,out)=>{
          const delta=a*min(1.75,max(0,age-1.22))
          fly(i,age-delta,height,out,tmpQ)
          side.set(s*8.92,.17,-6.7).applyQuaternion(tmpQ)
          out.add(side)
        })
      }
    }
    let slot=6
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        base.set(s*11,-7.42+16*ex,24+i*29-58+72*ex)
        squadron.place(slot++,base,id,.94,0,1)
      }
      const line=s<0?3:2,age=launchTime-(s<0?0:1.8)
      for(let i=0;i<line;i++){
        const next=i===line-1?(s<0?61:43):-36+(i+1)*28
        const tow=ease((age-2.34-.24*(line-1-i))*.56)
        base.set(s*11,height,T.MathUtils.lerp(-36+i*28,next,tow))
        squadron.place(slot++,base,id,1,0,1)
      }
    }
    squadron.flush()
  }
}
