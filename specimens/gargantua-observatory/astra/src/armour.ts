import * as THREE from 'three'

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const X = v(1,0,0), Y = v(0,1,0)
const turn = (a: number) => new THREE.Quaternion().setFromAxisAngle(X, -a)
const rad = (a: number) => a * Math.PI / 180
const at = (x: number, a: number, r: number, t = 0) =>
  v(x, Math.sin(a) * r + Math.cos(a) * t, Math.cos(a) * r - Math.sin(a) * t)
type P = [number,number]
type Mat = THREE.MeshStandardMaterial

// All four maps share the same tooling. Heights are differentiated in tangent space,
// so a sheet seam catches the Sun independently of the paint under it.
function plating(renderer:THREE.WebGLRenderer, kind:'tile'|'glass'|'foil'|'name'|'id') {
  const decal = kind === 'name' || kind === 'id'
  const width = decal ? 896 : kind==='foil' ? 256 : 512
  const height = decal ? 160 : kind==='foil' ? 256 : 384
  const canvas = () => {
    const surface = document.createElement('canvas')
    surface.width=width; surface.height=height
    return surface.getContext('2d')!
  }
  const paint=canvas(), bump=canvas(), rough=canvas(), lit=canvas()
  let seed=0xcd979781
  const random = () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function rect(x:number,y:number,w:number,h:number, color:string, level:number, grain:number, glow='#000'){
    for(const [c,ink] of [[paint,color],[bump,'rgb('+[level,level,level].join(',')+')'],[rough,'rgb('+[grain,grain,grain].join(',')+')'],[lit,glow]] as const) {
      c.fillStyle=ink
      c.fillRect(x,y,w,h)
    }
  }
  const gradient = (...colors:string[]) => {
    const g=paint.createLinearGradient(0,0,width*.23,height)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    paint.fillStyle=g; paint.fillRect(0,0,width,height)
  }
  if(kind==='glass') {
    rect(0,0,width,height,'#fff',136,50)
    // Cool dielectric over silver. Long bands of sky are reflected in each facet.
    gradient('#b7d7ef','#658396','#3e5064','#7b96ab','#dae7e6','#a5b9c9','#667c93','#32495d')
    for(let i=0;i<8;i++){
      for(let j=0;j<4;j++){
        rect(i*64+1,j*96+1,62,94,'rgba(25,33,45,'+random()*.24+')',120+Math.floor(random()*8),30+Math.floor(random()*24))
        for(let k=1;k<8;k++) {
          paint.fillStyle='rgba(238,242,240,.13)'
          paint.fillRect(i*64+k*8,j*96+1,.8,94)
        }
      }
    }
    for(let i=0;i<9;i++)rect(i*64-1,0,2,height,'#344252',70,126)
    for(let i=0;i<5;i++)rect(0,i*96-1,width,2,'#253a48',70,130)
    for(let i=0;i<5;i++)rect(i*128-1,0,1.8,height,'#e7bd7f',172,115)
    rect(0,191,width,2,'#d9cab3',176,109)
  } else if(kind==='foil') {
    rect(0,0,width,height,'#dea347',115,106)
    for(let i=0;i<1050;i++){
      const a=random()*2*Math.PI, x=random()*width, y=random()*height, s=random()*35+8
      const l=random()
      for(const [c,color] of [[paint,'hsla('+(31+random()*9)+',81%,'+(32+45*l)+'%,.62)'],[bump,'rgba(240,240,240,'+(l*.55)+')'],[rough,'rgba(32,32,32,'+(l*.58)+')']] as const) {
        c.fillStyle=color; c.beginPath(); c.moveTo(x,y)
        c.lineTo(x+s*Math.cos(a),y+s*Math.sin(a))
        c.lineTo(x+s*Math.cos(a+0.24),y+s*Math.sin(a+.24));c.fill()
      }
    }
    for(let j=0;j<width;j+=64){
      rect(j,0,2,height,'#6d411b',40,152)
      rect(0,j,width,2,'#795029',40,152)
    }
  } else if(kind==='tile'){
    rect(0,0,width,height,'#77838c',101,137)
    rect(2,2,width-4,height-4,'#d8d8cf',122,142)
    for(let i=0;i<5;i++) {
      const x=i*100+5, y=8+Math.floor(random()*16)
      rect(x,y,96,302,'#a2a8a9',95,128)
      rect(x+1,y+1,94,300,i%3===2?'#c9cdcb':'#dbddd9',135,134+Math.floor(random()*28))
      for (const dx of [5,86]) for(const dy of [5,291]) {
        rect(x+dx,y+dy,4,4,'#5a5952',74,96)
      }
      if(i===0 || i===3){
        rect(x+12,y+24,72,32,'#838584',112,139)
        rect(x+14,y+26,68,28,'#b8b9b6',127,126)
        for(let j=0;j<10;j++)rect(x+20+j*6,y+30,3,20,'#343a40',53,178)
      }
      rect(x+6,336,82,30,'#b4b6b2',125,150)
      rect(x+12,338,66,8,'#444343',90,180)
      for(let j=0;j<3;j++) rect(x+14+j*21,340,18,4,'#fbdd9a',113,95,'#facc74')
    }
    rect(0,262,width,10,'#d28b42',130,163)
    rect(0,276,width,3,'#4b5052',121,130)
    for(let j=0;j<4;j++)rect(226+j*12,226,7,20,'#343b41',117,180)
  } else {
    rect(0,0,width,height,'#e5e2d6',128,149)
    rect(0,0,103,height,'#bd5629',131,156)
    rect(102,0,16,height,'#41474b',129,128)
    rect(124,0,7,height,'#d68735',129,146)
    rect(786,0,8,height,'#676d6a',126,137)
    rect(824,17,50,126,'#31383b',93,120)
    for(let i=0;i<6;i++)rect(829,24+20*i,40,8,'#999994',159,113)
    paint.fillStyle='#202b33'
    paint.font='900 112px Helvetica, Arial, sans-serif'
    if(kind==='name') {
      paint.fillText('COOPER',211,122)
      for(let i=0;i<4;i++)rect(175,54+15*i,24,8,'#25343d',123,149)
    } else {
      paint.font='900 130px Helvetica, Arial, sans-serif'
      paint.fillText('07',186,126)
      rect(363,20,4,120,'#37383a',132,155)
      paint.font='bold 39px monospace'
      paint.fillText('HABITAT',395,67)
      paint.font='bold 23px monospace'
      paint.fillText('SECTION  //  E-12',397,112)
      for (let j=0;j<9;j++)rect(655+11*j,32,7,44,'#2c373b',125,161)
    }
    for(let i=0;i<6;i++){
      paint.fillStyle='#f4dcc1'
      paint.beginPath();paint.moveTo(8,i*30);paint.lineTo(32,i*30)
      paint.lineTo(88,i*30-41);paint.lineTo(64,i*30-41);paint.fill()
    }
    for (const x of [148,765,803,882])for(const y of [10,142])rect(x,y,6,6,'#666967',83,142)
  }
  const n=bump.getImageData(0,0,width,height), p=paint.getImageData(0,0,width,height)
  const data=n.data.slice()
  const gain=kind==='foil' ? .018 : .009
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=4*(x+y*width)
    const sx=(data[x>0?i-4:i] - data[x<width-1?i+4:i])*gain
    const sy=(data[y<height-1?i+width*4:i] - data[y>0?i-width*4:i])*gain
    const scale=127/Math.sqrt(1+sx*sx+sy*sy)
    n.data[i]=128+sx*scale; n.data[i+1]=128+sy*scale; n.data[i+2]=128+scale
    const dust=(random()-.5)*(kind==='glass'?5:15)
    p.data[i]+=dust; p.data[i+1]+=dust; p.data[i+2]+=dust
  }
  bump.putImageData(n,0,0); paint.putImageData(p,0,0)
  function tex(c:CanvasRenderingContext2D,srgb=false){
    const t = new THREE.CanvasTexture(c.canvas)
    if(srgb)t.colorSpace=THREE.SRGBColorSpace
    t.anisotropy=renderer.capabilities.getMaxAnisotropy()
    return t
  }
  return new THREE.MeshStandardMaterial({
    name:kind, map:tex(paint,true), roughnessMap:tex(rough), normalMap:tex(bump),
    emissive:0xffffff,emissiveIntensity:.65,emissiveMap:tex(lit,true),
    roughness:1, metalness:kind==='glass'?.79:kind==='foil'?.68:decal?.24:.31,
    envMapIntensity:kind==='glass'?1.48:1,
  })
}

// Cross-section sweeps retain real bevels even when the camera is end-on.
// Vertex normals are radial across each band and split along milled profile edges.
class Bands {
  private p:number[]=[]; private n:number[]=[]; private uv:number[]=[]; private ix:number[]=[]
  sweep(a:number,b:number,steps:number,profile:P[],seal=false) {
    const xs=profile.map(q=>q[0]), min=Math.min(...xs), span=Math.max(...xs)-min
    for(let j=0;j<profile.length;j++){
      const [x0,r0]=profile[j], [x1,r1]=profile[(j+1)%profile.length]
      const d=Math.hypot(r1-r0,x1-x0)
      if(d<1e-5)continue
      const nx=(r0-r1)/d,nr=(x1-x0)/d
      for(let k=0;k<=steps;k++) {
        const t=k/steps, angle=a+(b-a)*t, s=Math.sin(angle), c=Math.cos(angle)
        const i=this.p.length/3
        this.p.push(x0,s*r0,c*r0,x1,s*r1,c*r1)
        this.n.push(nx,nr*s,nr*c,nx,nr*s,nr*c)
        this.uv.push((x0-min)/span,t,(x1-min)/span,t)
        if(k<steps)this.ix.push(i,i+1,i+2, i+2,i+1,i+3)
      }
    }
    if(seal)for(const end of [0,1]){
      const angle=end?b:a, s=Math.sin(angle), c=Math.cos(angle), sign=end?1:-1
      const i=this.p.length/3
      for(const [x,r] of profile){
        this.p.push(x,r*s,r*c); this.n.push(0,c*sign,-s*sign);this.uv.push((x-min)/span,r%1)
      }
      for(let j=2;j<profile.length;j++) if(end) this.ix.push(i,i+j-1,i+j);else this.ix.push(i,i+j,i+j-1)
    }
  }
  make(group:THREE.Group,material:Mat) {
    const geom = new THREE.BufferGeometry()
    geom.setIndex(this.ix)
    for(const [name,values,size] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2]] as const)
      geom.setAttribute(name,new THREE.Float32BufferAttribute(values,size))
    const obj = new THREE.Mesh(geom,material)
    obj.name='Sweep · '+material.name
    group.add(obj)
  }
}

class Batch {
  private instances = new Map<THREE.BufferGeometry,Map<Mat,THREE.Matrix4[]>>()
  private bands = new Map<Mat,Bands>()
  private cube=new THREE.BoxGeometry()
  private pipe=new THREE.CylinderGeometry(1,1,1,6,1,false)
  private plate=new THREE.PlaneGeometry()
  place(g:THREE.BufferGeometry,m:Mat,p:THREE.Vector3,q:THREE.Quaternion,size:THREE.Vector3) {
    if(!this.instances.has(g))this.instances.set(g,new Map())
    const bucket=this.instances.get(g)!
    if(!bucket.has(m))bucket.set(m,[])
    bucket.get(m)!.push(new THREE.Matrix4().compose(p,q,size))
  }
  box(m:Mat,p:THREE.Vector3,q:THREE.Quaternion,w:number,h:number,d:number) {
    this.place(this.cube,m,p,q,v(w,h,d))
  }
  face(m:Mat,p:THREE.Vector3,q:THREE.Quaternion,w:number,h:number) {
    this.place(this.plate,m,p,q,v(w,h,1))
  }
  rod(m:Mat,p:THREE.Vector3,end:THREE.Vector3,radius:number) {
    const dir = end.clone().sub(p), len=dir.length()
    this.place(this.pipe,m,p.clone().lerp(end,.5),new THREE.Quaternion().setFromUnitVectors(Y,dir.normalize()),v(radius,len,radius))
  }
  arc(m:Mat,a:number,b:number,segments:number,x:number,w:number,ri:number,ro:number,bevel=0,seal=false) {
    if(!this.bands.has(m))this.bands.set(m,new Bands())
    const l=x-w/2,r=x+w/2,t=Math.min(bevel,w*.48,(ro-ri)*.48)
    this.bands.get(m)!.sweep(a,b,segments,t>0 ?
      [[l,ri+t],[l,ro-t],[l+t,ro],[r-t,ro],[r,ro-t],[r,ri+t],[r-t,ri],[l+t,ri]] :
      [[l,ri],[l,ro],[r,ro],[r,ri]],seal)
  }
  finish(group:THREE.Group) {
    for(const [material,bands] of this.bands)bands.make(group,material)
    for(const [g,materials] of this.instances)for(const [m,matrices] of materials){
      const mesh=new THREE.InstancedMesh(g,m,matrices.length)
      matrices.forEach((mat,i)=>mesh.setMatrixAt(i,mat))
      mesh.name='Fittings · '+m.name
      group.add(mesh)
    }
  }
}

export function createArmour(renderer:THREE.WebGLRenderer){
  const hull=new THREE.Group(), wings=new THREE.Group()
  hull.name='01 · Ceramic pressure shell'; wings.name='02 · Paired heliostats'
  const body=new Batch(), reflectors=[new Batch(),new Batch()]
  const metal=(name:string,color:number,metalness:number,roughness:number)=>
    new THREE.MeshStandardMaterial({name,color,metalness,roughness})
  const ivory=metal('Ceramic white',0xebe9dc,.29,.34)
  const steel=metal('Titanium',0xa5b0ba,.75,.315)
  const dark=metal('Wolfram',0x34404c,.66,.43)
  const black=metal('Carbon fibre',0x151b21,.39,.56)
  const brass=metal('Heat exchangers',0xd78f40,.65,.33)
  const vermilion=metal('Safety paint',0xcb5129,.22,.44)
  const marker=metal('Guide strips',0xffdc9d,.12,.24)
  marker.emissive.set(0xffbb68)
  const strobe=metal('Running lights',0xebf7ff,.08,.26)
  strobe.emissive.set(0xc5e7ff)
  const tile=plating(renderer,'tile'), foil=plating(renderer,'foil'), glass=plating(renderer,'glass')
  const label=plating(renderer,'name'), id=plating(renderer,'id')
  const start=rad(80),stop=rad(320),tau=Math.PI*2, pitch=25.08/6
  const bay=(i:number)=>(i-2.5)*pitch

  // Pressure liner, quilting, annular ribs, and the service runs between bays.
  body.arc(dark,start,stop,144,0,25.16,6.52,6.7,.025,true)
  for(let i=0;i<6;i++){
    const x=bay(i)
    for(let j=0;j<18;j++){
      const a=start+(stop-start)*j/18,b=start+(stop-start)*(j+1)/18
      const isolator=j===1 || j===16 || ((j===6 || j===11) && (i===1 || i===4))
      body.arc(isolator?foil:tile,a+.003,b-.003,6,x,pitch-.32,6.688,6.793,.022,true)
      if(isolator){
        for(const dx of [-1.38,0,1.38]) {
          body.box(steel,at(x+dx,(a+b)/2,6.817),turn((a+b)/2),.057,1.575,.075)
        }
      }
    }
    for(const j of [2,6,12,16]){
      const a=start+(stop-start)*j/18
      body.box(black,at(x,a,6.814),turn(a),pitch-.30,.22,.086)
      body.rod(steel,at(x-1.98,a,6.89,-.055),at(x+1.98,a,6.89,-.055),.054)
      body.rod(brass,at(x-1.98,a,6.89,.067),at(x+1.98,a,6.89,.067),.048)
      for(const dx of [-1.57,.64,1.56])body.box(steel,at(x+dx,a,6.905),turn(a),.083,.31,.118)
    }
  }
  for(let i=-2;i<=2;i++){
    const x=pitch*i
    body.arc(black,start,stop,96,x,.40,6.67,6.886,.018,true)
    body.arc(steel,start,stop,96,x,.226,6.88,6.99,.03,true)
    for(const side of [-1,1])body.arc(ivory,start,stop,96,x+side*.145,.056,6.84,7.037,0,true)
    for(let j=0;j<=24;j++){
      const a=start+(stop-start)*j/24
      body.box(j%3?steel:ivory,at(x,a,7.01),turn(a),.40,j%3?.16:.39,.16)
      if(j%3===0)body.box(j%6?dark:vermilion,at(x,a,7.105),turn(a),.263,.135,.042)
    }
  }

  // Each bearing is assembled from full circular races and segmented replaceable shoes.
  for(const side of [-1,1]){
    const x=side*12.81
    body.arc(dark,0,tau,180,x,.63,6.24,7.035,.076)
    body.arc(steel,0,tau,180,x,.68,6.16,6.37,.038)
    body.arc(black,0,tau,180,x+side*.012,.73,6.375,6.695,.04)
    body.arc(brass,0,tau,180,x+side*.357,.045,6.45,6.49)
    body.arc(ivory,0,tau,180,x+side*.35,.062,6.61,6.71,.013)
    body.arc(steel,0,tau,180,x-side*.24,.09,7.0,7.115,.025)
    body.arc(black,0,tau,180,x,.35,7.018,7.072)
    body.arc(steel,0,tau,180,x+side*.245,.082,7.019,7.12,.022)
    for(let j=0;j<48;j++){
      const a=tau*j/48,b=tau*(j+1)/48,t=(a+b)*.5, q=turn(t)
      body.arc(j%12===7?vermilion:ivory,a+.005,b-.005,4,x,.765,6.735,7.05,.034,true)
      body.arc(j%4===1?brass:steel,a+.01,b-.01,4,x,.709,6.192,6.319,.025,true)
      body.box(dark,at(x+side*.387,t,6.868),q,.04,.37,.115)
      body.box(j%4?steel:strobe,at(x+side*.412,t,6.868),q,.035,j%4?.295:.19,.057)
      body.box(steel,at(x+side*.386,a,6.486),turn(a),.048,.062,.246)
      if(j%2===0){
        const wide=j%6===0
        body.box(dark,at(x,a,7.094),turn(a),.73,wide?.51:.225,.124)
        body.box(wide?ivory:steel,at(x,a,7.185),turn(a),.597,wide?.431:.13,.09)
        if(wide) {
          body.box(black,at(x,a,7.234),turn(a),.41,.157,.029)
          body.box(marker,at(x,a,7.252),turn(a),.248,.09,.021)
        }
      }
    }
  }

  for (const side of [-1,1]){
    const mirrors=reflectors[side>0?0:1]
    const a=side>0?start:stop, faceAngle=a-side*Math.PI*.5
    const q=turn(faceAngle), radQ=turn(a)
    const edge=(x:number,r:number,front=0)=>at(x,a,r,-front*side)
    body.box(black,edge(0,6.659,.062),q,25.13,.672,.151)
    body.box(steel,edge(0,6.334,.147),q,25.12,.079,.13)
    body.box(ivory,edge(0,6.977,.147),q,25.13,.087,.142)
    body.rod(brass,edge(-12.48,6.506,.172),edge(12.48,6.506,.172),.058)
    body.rod(steel,edge(-12.48,6.762,.172),edge(12.48,6.762,.172),.088)
    for(let i=0;i<6;i++){
      const x=bay(i)
      if(i===1 || i===4){
        body.box(steel,edge(x,6.656,.248),q,3.91,.726,.1)
        body.face(i===1?label:id,edge(x,6.656,.302),q,3.795,.671)
      }else{
        body.box(foil,edge(x,6.652,.226),q,3.39,.462,.109)
        for(let k=-4;k<5;k++){
          const anchor=x+k*.415
          body.box(steel,edge(anchor,6.654,.289),q,.063,.544,.068)
          if(k%3===0) {
            body.box(black,edge(anchor,6.641,.327),q,.28,.243,.046)
            body.box(marker,edge(anchor,6.641,.357),q,.186,.088,.026)
          }
        }
      }
      for(const dx of [-1.207,1.207]) {
        body.box(dark,edge(x+dx,7.011,-.133),radQ,.496,.526,.259)
        body.rod(steel,edge(x+dx-.396,7.074,-.086),edge(x+dx+.396,7.074,-.086),.129)
        body.rod(brass,edge(x+dx-.174,7.074,-.086),edge(x+dx+.174,7.074,-.086),.146)
      }
    }
    for(let i=-3;i<=3;i++){
      const x=i*pitch
      body.box(dark,edge(x,6.66,.206),q,.387,.832,.212)
      body.box(ivory,edge(x,6.664,.348),q,.268,.742,.139)
      body.box(i%2?vermilion:black,edge(x,6.635,.42),q,.279,.204,.038)
      body.box(strobe,edge(x,6.392,.424),q,.134,.057,.043)
    }

    // Two banks of split heliostats. Each leaf pivots outside the lip, with
    // exposed pistons on the shaded side and a fine seam down the silvered face.
    for(let i=0;i<6;i++){
      const x=bay(i), curl=i===0 || i===5
      const tilt=rad(curl?36:45)+(i%2?.036:-.036)
      const angle=a-side*tilt, panelQ=turn(angle)
      const h=curl?2.01:2.38, w=pitch-.22
      const base=edge(x,7.142,-.077)
      const leaf=(dx:number,l:number,z=0)=>base.clone().add(at(dx,angle,z,l*side))
      mirrors.box(black,leaf(0,h/2),panelQ,w,h,.091)
      mirrors.face(glass,leaf(0,h/2,.048),panelQ,w-.105,h-.108)
      mirrors.box(brass,leaf(0,h/2,.058),panelQ,.038,h-.085,.036)
      for(const k of [-1,1]) {
        mirrors.box(steel,leaf(k*(w/2-.031),h/2,.011),panelQ,.087,h+.012,.144)
        mirrors.box(ivory,leaf(k*(w/2-.034),h/2,.087),panelQ,.045,h,.038)
        mirrors.box(steel,leaf(0,h*(k+1)/2,.008),panelQ,w,.086,.142)
        mirrors.box(brass,leaf(0,h*(k+1)/2,.087),panelQ,w-.079,.025,.038)
        const dx=k*1.207
        const piston=edge(x+dx,7.0,-1.584), support=leaf(dx,h*.708,-.137)
        mirrors.rod(steel,piston,support,.074)
        mirrors.rod(dark,piston,piston.clone().lerp(support,.61),.102)
        mirrors.box(steel,leaf(dx,h/2,-.11),panelQ,.107,h,.127)
        mirrors.rod(steel,leaf(dx,h*.20,-.15),leaf(0,h*.755,-.079),.04)
        mirrors.rod(brass,leaf(dx,h*.74,-.159),leaf(0,h*.30,-.074),.038)
        mirrors.box(ivory,leaf(k*(w*.5-.161),h-.025,.06),panelQ,.278,.175,.157)
        mirrors.box(k===1?marker:dark,leaf(k*(w*.5-.153),h-.025,.152),panelQ,.166,.076,.033)
      }
    }
  }
  body.finish(hull)
  for(const batch of reflectors) {
    const leaf=new THREE.Group()
    batch.finish(leaf)
    wings.add(leaf)
  }
  const amber=new THREE.Color(0xffb45a),blueWhite=new THREE.Color(0x76cdff)
  function update(time:number,night:number,blue:number) {
    marker.emissive.copy(amber).lerp(blueWhite,blue)
    marker.emissiveIntensity=1.58+night*1.44
    strobe.emissiveIntensity=1.33+night*1.21+1.92*Math.pow(.5+.5*Math.cos(2.88*time),22)
    tile.emissiveIntensity=.55+night*2.19
  }
  update(0,0,0)
  return {hull,wings,update}
}
