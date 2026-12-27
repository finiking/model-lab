import * as T from 'three'

const tau = Math.PI * 2, v = (x=0, y=0, z=0) => new T.Vector3(x,y,z)
const polar = (x:number,r:number,a:number) => v(x,r*Math.sin(a),r*Math.cos(a))
const standard = (c:number,m=.58,r=.34) => new T.MeshStandardMaterial({color:c,metalness:m,roughness:r})
const lamp = (r:number,g:number,b:number) => new T.MeshBasicMaterial({color:new T.Color(r,g,b)})
const alloy=standard(0xbdb9b0), chalk=standard(0xf5f2e8,.34), dark=standard(0x242931), seal=standard(0x0b1017,.2)
const bronze=standard(0xc98239,.68,.31),glass=standard(0x142637,.84,.12),rim=standard(0x7e8a94,.72)
const light=lamp(3.9,1.55,.32), ice=lamp(.75,2.15,3.2), red=lamp(3,.13,.02)
const up=v(0,1,0)
const block=new T.BoxGeometry()
const rod=new T.CylinderGeometry(1,1,1,10)
const unit=new T.Object3D()
type Mat = T.Material

// Compact instancing for the repeated service frames, rail segments and fasteners.
class Frame {
  items=new Map<T.BufferGeometry,Map<Mat,T.Matrix4[]>>()
  constructor(public parent:T.Group){}
  add(geo:T.BufferGeometry,mat:Mat,pos:T.Vector3,scale:T.Vector3,rot:number | T.Quaternion=0){
    if(!this.items.has(geo)) this.items.set(geo,new Map())
    const batch=this.items.get(geo)!
    if(!batch.has(mat)) batch.set(mat,[])
    unit.position.copy(pos)
    unit.scale.copy(scale)
    if(typeof rot==='number')unit.rotation.set(-rot,0,0)
    else unit.quaternion.copy(rot)
    unit.updateMatrix()
    batch.get(mat)!.push(unit.matrix.clone())
  }
  panel(mat:Mat,x:number,r:number,a:number,dx:number,dy:number,dz:number){
    this.add(block,mat,polar(x,r,a),v(dx,dy,dz),a)
  }
  beam(m:Mat,start:T.Vector3,end:T.Vector3,d:number,flat=0){
    const a=end.clone().sub(start), len=a.length()
    this.add(flat ? block : rod,m,start.clone().lerp(end,.5),v(d,len,flat||d),new T.Quaternion().setFromUnitVectors(up,a.normalize()))
  }
  finish(){
    for(const [geometry,materials] of this.items) for(const [material,transforms] of materials) {
      const mesh = new T.InstancedMesh(geometry,material,transforms.length)
      transforms.forEach((m,i)=>mesh.setMatrixAt(i,m))
      this.parent.add(mesh)
    }
  }
}
function axle(parent:T.Object3D,m:Mat,x:number,r:number,dx:number,r2=r,n=64){
  const tube=new T.Mesh(new T.CylinderGeometry(r2,r,dx,n),m)
  tube.rotation.z=-Math.PI/2
  tube.position.x=x
  parent.add(tube)
  return tube
}
function hoop(parent:T.Object3D,m:Mat,x:number,r:number,d:number,steps=96){
  const ring=new T.Mesh(new T.TorusGeometry(r,d,8,steps),m)
  ring.rotation.y=Math.PI/2
  ring.position.x=x
  parent.add(ring)
  return ring
}
function rotary(){
  const rotor=new T.Group(), f=new Frame(rotor)
  for(const [x,r,d,mat] of [
    [13.19,6.16,.16,dark],[13.38,6.2,.061,alloy],[13.4,5.81,.07,rim],[13.31,5.91,.025,light],
    [13.44,4.85,.055,rim],[13.49,4.96,.036,bronze],[13.4,4.82,.024,alloy],
    [13.8,2.17,.073,alloy],[13.83,2.3,.036,bronze],[13.82,2.04,.056,dark]
  ] as const) hoop(rotor,mat,x,r,d,144)
  for(let i=0;i<120;i++){
    const a=i*tau/120
    f.panel(i%5===0?rim:dark,13.27,6.01,a,.17,.304,.31)
    f.panel(i%10===0?bronze:i%5===0?dark:alloy,13.405,6.014,a,.119,.285,.208)
    f.panel(i%4===0?ice:seal,13.47,6.04,a,.012,.136,.043)
    if(i%2===0)f.panel(rim,13.49,4.89,a,.155,.045,.21)
    if(i%5===0){
      f.panel(seal,13.46,6.08,a,.21,.145,.61)
      f.panel(chalk,13.57,6.08,a,.055,.113,.56)
      f.panel(light,13.608,6.24,a,.015,.098,.052)
    }
  }
  for(let i=0;i<6;i++){
    const a=i*tau/6+.195
    for(const s of [-1,1]){
      f.beam(rim,polar(13.47,4.86,a),polar(13.25,6.01,a+s*.22),.053)
      f.beam(alloy,polar(13.48,4.88,a+s*.02),polar(13.36,6.01,a+s*.119),.067)
      f.beam(dark,polar(13.8,1.23,a+s*.158),polar(13.38,5.9,a+s*.032),.065)
      f.beam(alloy,polar(13.86,1.23,a+s*.114),polar(13.49,5.9,a+s*.026),.034)
      f.beam(bronze,polar(13.95,1.6,a+s*.077),polar(13.56,5.87,a+s*.019),.023)
      f.beam(rim,polar(13.84,2.15,a+s*.048),polar(13.5,4.84,a+s*.232),.019)
      f.beam(rim,polar(13.46,4.87,a+s*.22),polar(13.4,6.03,a+s*.44),.023)
    }
    for(let k=0;k<13;k++){
      const r=1.35+k*.349, x=13.81-(r-1.35)*.09
      const s=k%2?1:-1
      f.beam(dark,polar(x,r,a+.155*s/r),polar(x-.032,r+.35,a-.155*s/(r+.35)),.029)
      f.panel(k%3?alloy:chalk,x+.101,r,a,.086,.174,.325)
      f.panel(seal,x+.15,r,a,.02,.052,.25)
      if(k%3===0)f.panel(light,x+.169,r,a,.02,.042,.095)
    }
    f.panel(dark,13.52,5.71,a,.37,.56,.68)
    f.panel(chalk,13.73,5.67,a,.11,.48,.72)
    f.panel(bronze,13.796,5.61,a,.06,.51,.113)
    f.panel(seal,13.796,5.85,a,.01,.27,.18)
    for(let j=-3;j<4;j++)f.panel(rim,13.819,5.85+j*.021,a,.018,.227,.01)
    f.panel(dark,13.77,2.053,a,.38,.468,.58)
    f.panel(bronze,13.971,2.05,a,.09,.33,.45)
    f.panel(chalk,14.023,2.08,a,.035,.243,.292)
    f.panel(ice,14.043,2.04,a,.01,.145,.04)
  }
  f.finish()
  rotor.name='Counter-rotating transfer ring'
  return rotor
}
function docking(){
  const dock=new T.Group(), f=new Frame(dock)
  dock.name='Cooper • axial port 07'
  axle(dock,dark,12.08,.9,1.47,1.38)
  axle(dock,alloy,12.39,1.19,1.32,1.59)
  axle(dock,dark,13.54,1.56,1.49)
  axle(dock,rim,14.43,1.38,.88,1.25)
  axle(dock,bronze,14.74,1.28,.13)
  axle(dock,dark,15.1,1.125,.75,.91)
  axle(dock,seal,15.38,.9,.36)
  axle(dock,glass,15.6,.72,.068)
  for(const [x,r,d,mat] of [
    [11.61,1.026,.08,bronze],[11.95,1.152,.05,dark],[12.67,1.486,.109,alloy],
    [12.89,1.548,.043,light],[13.122,1.592,.085,bronze],[13.64,1.606,.08,alloy],
    [14.07,1.569,.08,alloy],[14.273,1.495,.105,dark],[14.46,1.376,.071,alloy],
    [14.82,1.253,.066,alloy],[15.06,1.086,.079,dark],[15.47,.956,.083,chalk],
    [15.593,.851,.041,bronze],[15.623,.764,.018,ice],[15.646,.563,.04,rim],
    [15.663,.48,.021,light],[15.664,.31,.04,seal]
  ] as const)hoop(dock,mat,x,r,d,72)
  for(let i=0;i<36;i++){
    const a=i*tau/36
    f.panel(i%3===1?bronze:rim,13.54,1.592,a,.48,.227,.096)
    f.panel(i%6?alloy:bronze,14.364,1.4,a,.31,.195,.185)
    f.panel(i%3===2?bronze:chalk,14.68,1.31,a,.213,.184,.13)
    f.panel(seal,14.515,1.463,a,.144,.146,.059)
    f.panel(i%3?alloy:dark,15.03,1.073,a,.227,.134,.142)
    f.panel(dark,15.58,.944,a,.099,.07,.17)
    if(i%3===0){
      f.panel(i%6?red:ice,15.64,.955,a,.031,.063,.08)
      f.panel(dark,12.645,1.49,a,.608,.41,.266)
      f.panel(chalk,12.654,1.636,a,.488,.31,.136)
      f.panel(seal,14.02,1.62,a,.619,.345,.14)
      f.panel(chalk,14.05,1.73,a,.545,.308,.105)
      f.panel(bronze,14.19,1.8,a,.093,.317,.037)
      f.panel(light,14.346,1.73,a,.035,.232,.05)
      f.panel(blackPanel,15.63,.618,a,.059,.041,.24)
    }
  }
  // Asymmetrical comms aerials and approach booms.
  for(const [a,l] of [[-.86,2.2],[1.34,1.22],[3.65,1.65]]){
    f.beam(rim,polar(14.4,1.3,a),polar(14.4,l+1.3,a),.036)
    f.beam(alloy,polar(13.9,1.54,a),polar(14.4,l+.95,a),.024)
    f.panel(bronze,14.4,l+1.07,a,.29,.12,.32)
    f.panel(red,14.4,l+1.324,a,.072,.072,.093)
  }
  f.finish()
  return dock
}
const blackPanel=standard(0x282b30)

function puffMap(){
  const c=document.createElement('canvas'); c.width=c.height=256
  const ctx=c.getContext('2d')!
  let seed=78343
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<380;i++){
    const a=rand()*tau,d=rand()**.65*85,x=128+Math.cos(a)*d,y=128+Math.sin(a)*d
    const g=ctx.createRadialGradient(x,y,0,x,y,rand()*36+6)
    g.addColorStop(0,'rgba(255,255,255,'+(.04+.19*rand())+')');g.addColorStop(1,'rgba(225,232,255,0)')
    ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
  }
  return new T.CanvasTexture(c)
}
function solar(){
  const core=new T.Group(), f=new Frame(core)
  core.name='Zero-g solar collector'
  const sun=lamp(7,4.7,2.3), well=new T.MeshBasicMaterial({blending:T.AdditiveBlending,color:0xffcd89,depthWrite:false,transparent:true,opacity:.078})
  axle(core,sun,0,.074,24.2)
  axle(core,well,0,.167,23.8)
  for(let i=-8;i<=8;i++){
    const x=i*1.368
    axle(core,dark,x,.193,.117)
    hoop(core,bronze,x,.209,.028,24)
    for(let j=0;j<4;j++){
      const a=j*tau/4+i*.27
      f.panel(chalk,x,.185,a,.147,.056,.141)
      f.panel(light,x,.277,a,.054,.053,.061)
      if(i!==8)f.beam(rim,polar(x,.186,a),polar(x+1.368,.186,a+.27),.009)
    }
  }
  for(const k of [-1,1]){
    axle(core,rim,k*11.47,.69-k*.36,1.55,.69+k*.36)
    for(let i=0;i<7;i++)
      hoop(core,i%3===0?light:dark,k*(10.74+i*.154),.369+i*.074,.038,40)
  }
  f.finish()
  const mat=new T.SpriteMaterial({map:puffMap(),color:0xfff8ee,opacity:.215,transparent:true,depthWrite:false})
  const clouds=new T.Group()
  for(let i=0;i<116;i++){
    const cloud=new T.Sprite(mat),x=(i/115-.5)*21.6
    cloud.position.set(x,1.09+.32*Math.sin(x*.84)+.18*Math.sin(9*x),.7*Math.cos(x*.56)+.45*Math.sin(x*17))
    const d=(.75+Math.sin(x*2.45)*.23+Math.cos(4*x)*.38+Math.sin(6*x)*.14)
    cloud.scale.set(d*1.78,d,.65)
    clouds.add(cloud)
  }
  core.add(clouds)
  return {core,update(t:number,night:number,blue:number,flare:number){
    clouds.rotation.x=.16*Math.sin(t*.084)
    mat.opacity=.096-night*.07
    mat.color.setRGB(1-.37*night,.949-.25*night,.847+.15*blue)
    sun.color.setRGB(6.7-5.4*night-2*blue,4.35-3.91*night+blue,2.12-2.02*night+4*blue).multiplyScalar(1+flare*.7)
    well.opacity=.079-night*.062+flare*.12
  }}
}

// Lifting-body transports modelled as paired chines, with individual engine bells.
function vehicle(){
  const ship=new T.Group(), frame=new Frame(ship)
  const shape=(profiles:number[][],m:Mat)=>{
    const points:number[]=[], idx:number[]=[]
    profiles.forEach(([x,w,b,t,q],i)=>{
      for(const [z,y] of [[-w,b],[w,b],[w*.97,b+.034],[w*q,t],[-w*q,t],[-w*.97,b+.034]])points.push(x,y,z)
      if(i)for(let j=0;j<6;j++){
        const k=6*(i-1),a=k+j,b=k+(j+1)%6
        idx.push(a,a+6,b+6,a,b+6,b)
      }
    })
    const e=profiles.length*6-6
    for(let i=1;i<5;i++)idx.push(0,i,i+1,e,e+i+1,e+i)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex(idx);const geom=g.toNonIndexed();geom.computeVertexNormals()
    const mesh=new T.Mesh(geom,m)
    ship.add(mesh);g.dispose()
  }
  shape([[-.91,.66,-.12,.026,.84],[-.49,.72,-.135,.11,.75],[.62,.252,-.084,.086,.67],[1.06,.113,-.047,.018,.85]],dark)
  shape([[-.94,.612,-.034,.145,.7],[-.49,.691,-.055,.192,.52],[.314,.344,-.033,.178,.74],[1.07,.104,-.018,.051,.61]],chalk)
  shape([[-.26,.257,.152,.242,.8],[.114,.245,.15,.273,.72],[.462,.22,.146,.226,.7],[.741,.151,.084,.123,.72]],glass)
  shape([[-.84,.267,.08,.192,.7],[-.12,.24,.151,.258,.84],[.018,.223,.157,.271,.77]],alloy)
  const thrusters:T.Mesh[]=[]
  for(const k of [-1,1]){
    const z=.33*k
    for(const [m,x,r,l] of [[dark,-.91,.147,.245],[bronze,-1.03,.123,.052],[seal,-1.06,.108,.069],[ice,-1.1,.083,.017]] as const){
      axle(ship,m,x,r,l,r,16).position.set(x,.012,z)
    }
    const fire=axle(ship,new T.MeshBasicMaterial({color:new T.Color(.43,2,4),transparent:true,opacity:.74,depthWrite:false,blending:T.AdditiveBlending}),-1.27,.002,.353,.077,10)
    fire.position.set(-1.27,.012,z);thrusters.push(fire)
    frame.beam(dark,v(-.93,.104,k*.504),v(-.61,.12,k*.659),.046,.119)
    frame.beam(alloy,v(.411,.196,k*.191),v(.455,.242,0),.014)
    frame.beam(bronze,v(.52,.137,k*.25),v(-.46,.178,.446*k),.025)
    frame.beam(rim,v(-.63,.165,.388*k),v(-.875,.347,k*.453),.047,.109)
    frame.add(block,k===1?red:ice,v(-.51,.051,.702*k),v(.096,.027,.028))
    for(let i=0;i<5;i++)frame.add(block,dark,v(-.36+i*.047,.192,.297*k),v(.02,.03,.095))
  }
  frame.beam(alloy,v(.094,.281,0),v(.713,.133,0),.012)
  frame.finish()
  return {ship,thrusters}
}
export function createMechanics(){
  const rotor=rotary(), hub=docking(), rings=new T.Group(), hubs=new T.Group(), craft=new T.Group()
  const remote=rotor.clone(), opposite=hub.clone()
  remote.rotation.y=Math.PI; opposite.rotation.y=Math.PI
  rings.add(rotor,remote)
  hubs.add(hub,opposite)
  const spine=solar()
  const fleet=[vehicle(),vehicle(),vehicle()]
  fleet.forEach(({ship},i)=>{ship.name='Ranger 0'+(1+i);craft.add(ship)})
  return {rings,hubs,spine:spine.core,craft,update(t:number,night:number,blue:number,flare:number,explode:number,flight:number,detail:number){
    rotor.rotation.x=-t*.046
    remote.rotation.x=t*.046
    for(const s of [1,-1]){
      const ring=s===1?rotor:remote, dock=s===1?hub:opposite
      ring.position.x=s*(s===1?16:27.75)*explode
      dock.position.x=s*(s===1?23:34.5)*explode
    }
    spine.update(t,night,blue,flare)
    fleet.forEach(({ship,thrusters},i)=>{
      const a=t*(i===1?.08:.045)+[.53,2.94,4.04][i]+flight*2.53
      if(i===0){
        ship.position.set(-3.55+4.8*Math.sin(a-.53)+flight*13,-8.25+.84*Math.cos(a)+flight*6.95,12.24+1.7*Math.sin(a))
        ship.position.lerp(v(-4.67+Math.sin(.13*t)*2,-.23+Math.sin(.16*t)*.65,4.24+.46*Math.cos(.16*t)),detail)
        ship.position.lerp(v(-16.62,-14.82,10.81),explode)
        ship.rotation.set(.22+detail*.53,.43+flight*.31-3.28*detail,.18+detail*.1)
      } else if(i===1){
        ship.position.set(17.88+1.62*Math.cos(a*.6),5.4*Math.sin(a),2.17*Math.cos(a))
        ship.rotation.set(a*.44,Math.PI-.29,.25)
      }else{
        ship.position.set(6.5+3.2*Math.cos(a),-11.72*Math.sin(a),11.72*Math.cos(a))
        ship.rotation.set(a-Math.PI+.13,-.31,.04)
      }
      if(i===1)ship.position.lerp(v(8.13,-12.5,6),explode)
      if(i===2)ship.position.lerp(v(15.4,-14.3,5),explode)
      ship.scale.setScalar([1.12-detail*.18,.55,.61][i]+explode*.26)
      for(const flame of thrusters){
        flame.scale.y=(1+flare*(4+i))*(.94+.12*Math.sin(36*t+i))
        flame.position.x=-1.094-.176*flame.scale.y
      }
    })
  }}
}
