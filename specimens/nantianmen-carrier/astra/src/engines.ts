import * as T from 'three'

type Mood = 'terminator' | 'aurora' | 'combat'
type Point = [number, number, number]
const TAU = 2 * Math.PI
const dark = new T.Color(0x101821)
const carbon = new T.Color(0x24303e)
const graphite = new T.Color(0x404f60)
const alloy = new T.Color(0x738394)
const chrome = new T.Color(0xaab6c3)
const ceramic = new T.Color(0xd2d7df)
const bronze = new T.Color(0xa47142)
const ochre = new T.Color(0xdca54d)
const cyan = new T.Color(.04, 2.1, 3.9)
const blue = new T.Color(.012, .39, .86)
const ice = new T.Color(.95, 3, 4.8)
const amber = new T.Color(3.9, 1.02, .12)
const gold = new T.Color(5.2, 2.3, .6)
const goldDim = new T.Color(.91, .28, .025)

function polar(r:number, y:number, a:number):Point {
  return [r*Math.sin(a), y, r*Math.cos(a)]
}

// A single vertex-colour batch per mechanical stage. All those separate
// machined faces and inset lights can then move as a unit at negligible CPU cost.
class Surface {
  positions:number[] = []
  colors:number[] = []
  quad(a:Point,b:Point,c:Point,d:Point,col:T.Color) {
    this.positions.push(...a,...b,...d,...b,...c,...d)
    for(let i=0;i<6;i++) this.colors.push(col.r,col.g,col.b)
  }
  // Revolve between two adjacent stations on a lathed section.
  band(ri:number,yi:number,ro:number,yo:number,col:T.Color,
       from=0,to=TAU,steps=Math.max(1,Math.round(64*(to-from)/TAU))) {
    for(let i=0;i<steps;i++){
      const a = T.MathUtils.lerp(from,to,i/steps)
      const b = T.MathUtils.lerp(from,to,(i+1)/steps)
      this.quad(polar(ri,yi,a),polar(ri,yi,b),polar(ro,yo,b),polar(ro,yo,a),col)
    }
  }
  // Slab with chamfered ends extruded along an axial interval.
  sector(ri:number,ro:number,y:number,h:number,a:number,b:number,
         col:T.Color,edge=graphite) {
    this.band(ri,y+h,ro,y+h,col,a,b)
    this.band(ro,y+h,ro,y,edge,a,b)
    this.band(ri,y,ri,y+h,edge,a,b)
    for(const s of [a,b]) this.quad(polar(ri,y,s),polar(ro,y,s),
        polar(ro,y+h,s),polar(ri,y+h,s),edge)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,
      top:T.Color,side=top) {
    const a = x-w/2, b = x+w/2, c=y-h/2, e=y+h/2, f=z-d/2, g=z+d/2
    this.quad([a,e,f],[a,e,g],[b,e,g],[b,e,f],top)
    this.quad([a,c,g],[a,c,f],[b,c,f],[b,c,g],side)
    this.quad([a,c,f],[a,c,g],[a,e,g],[a,e,f],side)
    this.quad([b,c,g],[b,c,f],[b,e,f],[b,e,g],side)
    this.quad([a,c,f],[a,e,f],[b,e,f],[b,c,f],side)
    this.quad([b,c,g],[b,e,g],[a,e,g],[a,c,g],side)
  }
  mesh(material:T.Material, solid:boolean) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    if(solid) geo.computeVertexNormals()
    const mesh = new T.Mesh(geo,material)
    mesh.castShadow = mesh.receiveShadow = solid
    return mesh
  }
}

function intake(s:Surface, l:Surface) {
  // Carbon skirt sinking into the hull and the upper, replaceable lip plates.
  s.band(31.95,10.9,32.1,12.1,carbon)
  s.band(32.1,12.1,30.6,13.45,alloy)
  s.band(30.6,13.45,26.72,13.45,dark)
  s.band(26.72,13.45,25.58,12.55,alloy)
  s.band(25.58,12.55,25.0,10.10,carbon)
  s.band(25,10.10,27.9,9.5,graphite)
  s.band(27.9,9.5,31.95,10.9,carbon)
  s.band(31.48,12.71,31.76,12.47,dark)
  s.band(27.43,13.48,26.97,13.48,chrome)
  l.band(25.46,12.23,25.32,11.68,cyan)
  for(let i=0;i<24;i++) {
    const a = TAU*i/24, b=a+TAU/24
    // Jointed radial tiles alternate with pairs of dark service doors.
    const tile = i%6===0 ? graphite : i%6===1 ? alloy : i%3===0 ? ceramic : chrome
    s.sector(27.62,30.52,13.45,.46,a+.006,b-.006,tile,alloy)
    s.band(30.52,13.91,31.32,12.88,tile,a+.006,b-.006)
    s.band(27.6,13.91,27.43,13.53,graphite,a+.006,b-.006)
    if(i%3===0) {
      s.band(28.2,13.94,29.9,13.94,dark,a+.035,b-.035)
      l.band(28.62,13.96,29.22,13.96,i%6===0?amber:ice,a+.05,b-.05)
      for(let j=0;j<4;j++) {
        const k=a+j*.056+.02
        s.band(26.4,13.23,25.69,12.66,ochre,k,k+.026)
      }
    } else {
      for(const k of [a+.02,b-.04])
        s.band(28.4,13.96,29,13.96,carbon,k,k+.019)
      s.band(30.13,13.92,30.32,13.92,graphite,a+.025,b-.025)
    }
    s.band(25.13,11.09,25,10.18,i%6===0?bronze:graphite,a+.01,b-.01)
    if(i%3!==1) l.band(25.58,12.67,25.88,12.9,amber,a+.02,b-.02)
  }
}

function casing(s:Surface,l:Surface) {
  // Deep cylinder with multiple bands of axial ribs exposed during separation.
  s.band(28.45,9.8,28.45,-6.9,carbon)
  s.band(28.45,-6.9,24,-6.9,alloy)
  s.band(24,-6.9,23.8,9.8,dark)
  s.band(23.8,9.8,28.45,9.8,graphite)
  for (const y of [-5,4.85,7.3]) {
    s.band(28.84,y,28.84,y+.62,alloy)
    s.band(28.45,y+.78,28.84,y+.62,chrome)
  }
  for(let i=0;i<32;i++) {
    const a = TAU*i/32, b=a+TAU/32
    s.sector(28.35,28.76,-3.92,8.36,a+.018,b-.018,i%4===2?bronze:graphite,graphite)
    l.band(28.81,-3.24,28.81,3.91,i%4===2?amber:blue,a+.064,a+.124)
    s.sector(24,27.15,9.82,.76,a+.012,b-.012,i%4?alloy:carbon)
    if(i%4===0) l.band(24.5,10.61,26.62,10.61,ice,a+.053,b-.053)
    // Inlet guide vanes, swept forward and partially opened.
    s.quad(polar(20.4,10.75,a+.18),polar(20.65,10.12,a+.24),
           polar(24.32,10.09,a+.12),polar(24.26,11.27,a),i%2?graphite:alloy)
    s.quad(polar(20.4,10.75,a+.18),polar(20.4,10.46,a+.191),
           polar(24.26,10.99,a+.011),polar(24.26,11.27,a),chrome)
  }
  l.band(23.1,9.86,23.91,9.86,cyan)
  s.band(23.13,9.92,22.75,9.64,chrome)
  s.band(22.75,9.64,22.75,8.39,dark)
  l.band(22.7,8.4,22.66,5.27,blue)
  s.band(22.65,5.27,22.65,-3.1,graphite)
  l.band(22.51,-2.76,4.2,-2.76,new T.Color(.003,.122,.208))
  s.band(4.2,-2.76,4.2,8.67,dark)
  for(const r of [6,16.2,21.8]) l.band(r,-2.71,r+.46,-2.71,cyan)
  // Stationary support trusses below the rotating fans.
  for(let j=0;j<8;j++) {
    const a=TAU*j/8
    s.quad(polar(5,-5,a-.16),polar(5,-5,a+.16),
           polar(24,-6.24,a+.03),polar(24,-6.24,a-.03),alloy)
  }
  s.band(0,-5.5,23.88,-5.5,dark)
  l.band(4,-5.6,8,-5.6,blue)
  l.band(13,-5.6,16,-5.6,cyan)
}

function impeller(s:Surface,l:Surface,top:boolean) {
  const n = top ? 21 : 27
  const y = top ? 9.75 : 4.5
  const dir = top ? 1 : -1
  const gap = TAU/n
  for(let j=0;j<n;j++) {
    const angle=gap*j
    function p(t:number,u:number):Point {
      const r = 4.6 + t*17.92
      const a = angle + dir*(.35*t*t - .095*t + gap*(.56+.32*t)*u)
      return polar(r,y+(1-t)*1.64-u*(2.18-1.3*t),a)
    }
    for(let k=0;k<5;k++) {
      const t=k/5,u=(k+1)/5
      s.quad(p(t,0),p(t,.115),p(u,.115),p(u,0),top?chrome:graphite)
      s.quad(p(t,.115),p(t,.84),p(u,.84),p(u,.115),
        top?(k===0?carbon:k===4?alloy:graphite):carbon)
      s.quad(p(t,.84),p(t,1),p(u,1),p(u,.84),dark)
    }
    if(top) {
      s.quad(p(.90,0),p(.90,.34),p(.96,.34),p(.96,0),bronze)
      l.band(21.35,10,22.12,10,j%3===0?ice:blue,angle+.246,angle+.316)
    }
  }
  if(!top) return
  // Faceted spinner and integral three-point inspection markings.
  s.band(6.95,8,6.95,11.14,carbon)
  s.band(6.95,11.14,6.34,11.82,alloy)
  l.band(6.34,11.82,5.72,11.82,cyan)
  s.band(5.72,11.82,4.15,13.33,graphite,0,TAU,18)
  s.band(4.15,13.33,2.23,13.75,alloy,0,TAU,18)
  s.band(2.23,13.75,1.68,13.35,dark)
  l.band(1.68,13.35,.03,13.35,amber)
  for(let i=0;i<3;i++) {
    const a=i*TAU/3
    s.band(4.02,13.42,2.67,13.73,ceramic,a,a+.53)
  }
}

function vectorBell(s:Surface,l:Surface) {
  s.band(27.8,-6.5,28.91,-9.8,graphite)
  s.band(28.91,-9.8,31.21,-11.5,carbon)
  s.band(31.21,-11.5,30.29,-12.4,chrome)
  s.band(30.29,-12.4,24.6,-12.4,dark)
  s.band(24.6,-12.4,22.22,-14.3,bronze)
  l.band(22.21,-14.3,21.32,-14.3,cyan)
  s.band(21.32,-14.3,20.48,-12,carbon)
  l.band(20.48,-12,19.09,-9.3,blue)
  s.band(19.09,-9.3,17.8,-9,alloy)
  l.band(17.8,-9,13.75,-8.7,cyan)
  l.band(13.75,-8.7,8.7,-8.7,ice)
  l.band(8.7,-8.7,6.56,-9,amber)
  s.band(6.56,-9,4.54,-12,bronze)
  l.band(4.54,-12,.01,-12.4,gold)
  s.band(27.8,-6.5,18.7,-6.5,alloy)
  s.band(18.7,-6.5,18.7,-9.5,graphite)
  for(let i=0;i<32;i++) {
    const a=TAU*i/32, b=a+TAU/32
    s.band(30.11,-12.6,25.03,-13.78,i%4?graphite:chrome,a+.013,b-.013)
    s.band(25.03,-13.78,22.42,-15.75,i%4?alloy:graphite,a+.026,b-.026)
    s.band(22.42,-15.75,21.8,-15.51,carbon,a+.026,b-.026)
    s.band(21.8,-15.51,22.11,-14.36,dark,a+.026,b-.026)
    l.band(28.36,-13.13,26.29,-13.59,i%4===0?gold:blue,a+.064,b-.064)
    s.band(20.45,-12.4,17.74,-9.23,i%2?bronze:carbon,a+.037,b-.037)
    l.band(30.05,-12.66,29.56,-12.82,i%4===0?ice:cyan,a+.033,b-.033)
    if (i%2===0) {
      s.quad(polar(7,-9.17,a),polar(7,-9.17,a+.113),
             polar(18,-9.95,a+.18),polar(18,-9.95,a+.14),bronze)
    }
  }
}

function mainDrive(s:Surface,l:Surface) {
  // Rectangular, bevel-ended afterbody. Nested sections form a deep slot
  // between the two rows of interleaved exhaust petals.
  const section = (x:number,y:number,z:number,c:number):Point[] =>
    [[x-c,y,z],[-x+c,y,z],[-x,y-c,z],[-x,-y+c,z],
     [-x+c,-y,z],[x-c,-y,z],[x,-y+c,z],[x,y-c,z]]
  let body = section(22.8,8.8,-68,4.3)
  const step = (x:number,y:number,z:number,c:number,m:T.Color,
                corners:T.Color=m, batch=s) => {
    const next=section(x,y,z,c)
    for(let j=0;j<8;j++) {
      const k=(j+1)%8
      batch.quad(body[j],body[k],next[k],next[j],j%2===1?corners:m)
    }
    body=next
  }
  step(28.4,10.7,-86,5.1,graphite,alloy)
  step(28.4,10.7,-91,5.1,alloy,chrome)
  step(28,10.3,-92,4.8,dark)
  step(27.1,10,-102,4.5,carbon,graphite)
  step(27,9.7,-103,4.1,bronze)
  step(26.65,9.46,-106,3.86,graphite,alloy)
  step(26.03,9.05,-110.25,3.4,carbon)
  step(24.3,7.47,-110.4,2.91,alloy)
  step(23.8,7,-110.08,2.57,gold,amber,l)
  step(22.6,6.5,-109.84,2.26,carbon)
  step(21.6,5.85,-109.48,2.14,bronze)
  step(21.3,5.5,-109.11,2.11,cyan,ice,l)
  l.box(0,0,-109.01,42.5,11,.14,blue)
  for(let i=-8;i<=8;i++) {
    const x=i*2.4
    l.box(x,0,-109.25,2.15,6.7,.56,ice)
    l.box(x,0,-109.68,2.04,3.7,.35,gold)
    s.box(x+1.16,0,-109.69,.25,9,1.24,graphite,bronze)
    for(const sign of [-1,1]) {
      const y=sign*9.2
      s.quad([x-1.11,y,-106],[x+1.11,y,-106],
        [x+1.03,.88*y,-111.9],[x-1.03,.88*y,-111.9],i%3?alloy:chrome)
      s.quad([x-1.03,.88*y,-111.9],[x+1.03,.88*y,-111.9],
             [x+.85,.78*y,-111.6],[x-.85,.78*y,-111.6],graphite)
      s.box(x,y*1.11,-96.6,2,.56,7.3,i%3?graphite:alloy,carbon)
      l.box(x,y*.77,-108,.62,.46,3.31,i%3?blue:amber)
      l.box(x,y*1.107,-101.05,.41,.46,1.4,i%3?goldDim:amber)
    }
  }
  for(const sign of [-1,1]) {
    for(let i=-2;i<=2;i++) {
      s.box(sign*27.7,i*1.75,-96,1.84,1.36,11.9,alloy,carbon)
      l.box(sign*28.66,i*1.75,-97.8,.11,.37,5,cyan)
    }
    s.box(sign*26.04,0,-107,2.42,10.83,8.1,alloy,graphite)
    l.box(sign*26.04,0,-111.19,1.07,7.85,.2,amber)
  }
}

// A short line integral through each jet in nozzle-local coordinates. The
// envelope is deliberately soft and irregular so the field reads as gas
// from side-on, grazing and on-axis views without crossed billboard planes.
const plumeVertex = /* glsl */ `
varying vec3 vP;
varying vec3 vEye;
void main(){
  vP = position;
  vEye = (inverse(modelViewMatrix) * vec4(0.,0.,0.,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const plumeFragment = /* glsl */ `
varying vec3 vP;
varying vec3 vEye;
uniform float uTime;
uniform float uPower;
uniform float uMain;

void main(){
  vec3 ray = vP - vEye;
  vec3 dir = ray * inversesqrt(max(1e-5, dot(ray,ray)));
  vec3 side = step(vec3(0.),dir);
  vec3 d = mix(vec3(-1.),vec3(1.),side)*max(abs(dir),vec3(1e-5));
  vec3 tExit = (mix(vec3(-1.,-1.,0.),vec3(1.),side)-vP)/d;
  float span = clamp(min(min(tExit.x,tExit.y),tExit.z),0.,3.);
  float dt = span * .0625;
  float noise = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 p = vP + dir * (dt * (.38 + noise*.24));
  vec3 field = vec3(0.);
  for(int i=0;i<16;i++){
    float z = clamp(p.z,0.,1.);
    float r2 = dot(p.xy,p.xy);
    float r = sqrt(max(r2,1e-5));
    float wave = .53*sin(59.*z-uTime*8. + 11.*p.x + p.y*9.)
               + .31*sin(217.*z-uTime*17. - p.x*20. + p.y*27.)
               + .16*sin(126.*z-uTime*14. + 41.*p.x - 37.*p.y);
    float flow = abs(fract(z*3.7 - .16 + .014*sin(uTime*5.8))-.5)*2.;
    float waist = mix(.14,.49,flow)*(1.-.54*z) + wave*.013;
    float taper = max(.12,.72 - z*.44 + wave*.015);
    float fade = (1.-smoothstep(.03,1.,z));
    float radial = r / max(1e-5,taper);
    float cone = exp(-radial*radial*2.65);
    float edge = abs(radial-.81);
    float grazing = 1. - clamp(abs(dot(dir.xy,p.xy)) / max(1e-5,r),0.,1.);
    float fresnel = grazing*grazing;
    float diamonds = exp(-abs(r-waist)*28.)*.84 + exp(-r2 * 48.)*1.36*(1.-flow);
    float sheath = exp(-edge*edge*81.)*(.068+fresnel*.27);
    float hot = exp(-z*11.-r2*6.7);
    vec3 cold = mix(vec3(.002,.26,.98),vec3(.003,.44,1.25),1.-z);
    vec3 plume = cold*(cone+sheath)*(1.+.12*wave)
                 + vec3(.014,.39,1.02)*diamonds
                 + vec3(.68,.39,.025)*hot*(.74+uMain);
    field += plume * fade * (1.-smoothstep(.78,1.,r));
    p += dir*dt;
  }
  gl_FragColor=vec4(field*dt*uPower,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeEngines(parent:T.Group){
  const metal = new T.MeshStandardMaterial({
    vertexColors:true, side:T.DoubleSide, roughness:.425, metalness:.53
  })
  const glow = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const boostGlow = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  function stage(name:string,build:(s:Surface,l:Surface)=>void,hot=false){
    const s = new Surface(), l=new Surface(), group=new T.Group()
    group.name=name
    build(s,l)
    if(s.positions.length) group.add(s.mesh(metal,true))
    if(l.positions.length) group.add(l.mesh(hot?boostGlow:glow,false))
    return group
  }
  const assembly = {
    cowl:stage('Sectional intake',intake),
    stator:stage('Annular induction stator',casing),
    first:stage('Inlet fan',(s,l)=>impeller(s,l,true)),
    second:stage('Return fan',(s,l)=>impeller(s,l,false)),
    exit:stage('Vector bell',vectorBell,true),
    stern:stage('Stern main drive',mainDrive,true)
  }
  const volume = new T.BoxGeometry(2,2,1).translate(0,0,.5)
  function gas(main:boolean) {
    const mat = new T.ShaderMaterial({
      uniforms:{uPower:{value:1},uTime:{value:0},uMain:{value:main?1:0}},
      vertexShader:plumeVertex, fragmentShader:plumeFragment,
      transparent:true, depthWrite:false, blending:T.AdditiveBlending
    })
    return mat
  }
  const liftGas=gas(false), mainGas=gas(true)
  const liftUnits:{cowl:T.Group,stator:T.Group,first:T.Group,second:T.Group,
    exit:T.Group,plume:T.Mesh,sign:number,scale:number}[]=[]
  const drives:T.Mesh[]=[]
  for(const sign of [-1,1]){
    for(const outer of [false,true]){
      const pack = new T.Group()
      const scale = outer ? .61 : 1, r = outer ? 21/29 : 1
      pack.name=outer?'Outboard lift pod':'Inboard lift pod'
      pack.position.set(sign*(outer?199:88),outer?-.1:0,outer?-41:12)
      pack.scale.set(r,scale,r)
      const cowl=assembly.cowl.clone(),stator=assembly.stator.clone()
      const first=assembly.first.clone(),second=assembly.second.clone()
      const exit=assembly.exit.clone()
      const plume = new T.Mesh(volume,liftGas)
      plume.scale.set(27,27,83)
      plume.position.y=-12.1
      plume.rotation.x=1.8
      plume.renderOrder=4
      exit.add(plume)
      pack.add(cowl,stator,first,second,exit)
      parent.add(pack)
      liftUnits.push({cowl,stator,first,second,exit,plume,sign,scale})
    }
    const pod=assembly.stern.clone()
    pod.position.x=sign*64
    const plume = new T.Mesh(volume,mainGas)
    plume.scale.set(33.8,10.6,126)
    plume.position.z=-110.2
    plume.rotation.y=Math.PI
    plume.renderOrder=4
    pod.add(plume)
    parent.add(pod)
    drives.push(plume)
  }
  return function updateEngines(time:number,explode:number,launchTime:number,mood:Mood){
    const pulse=(at:number)=>{
      const d=(launchTime-at)/.79
      return Math.exp(-d*d)
    }
    const launch = launchTime<0 ? 0 : pulse(1.16)+pulse(2.96)
    const combat = mood==='combat'?1:0
    const flicker=1+.024*Math.sin(8.2*time)+.011*Math.sin(23*time)
    const boost=1+.43*combat+.65*launch
    glow.color.setScalar((.89+.13*combat)*flicker)
    boostGlow.color.setScalar(.88*boost*flicker)
    for(const p of liftUnits){
      const travel=explode/p.scale
      p.cowl.position.y=84*travel
      p.stator.position.y=15*travel
      p.first.position.y=15*travel
      p.second.position.y=15*travel
      p.exit.position.y=-20*travel
      p.first.rotation.y=time*p.sign*1.55/p.scale
      p.second.rotation.y=-time*p.sign*2.37/p.scale
      p.plume.scale.z=(133+30*combat+15*launch)*(1-.65*explode)
      p.plume.visible=explode<.99
    }
    for (const plume of drives) {
      plume.scale.z=(187+41*combat+80*launch)*(1-.48*explode)
      plume.visible=explode<.99
    }
    liftGas.uniforms.uPower.value=1.36*flicker*boost*(1-explode)
    mainGas.uniforms.uPower.value=1.48*flicker*boost*(1-explode)
    liftGas.uniforms.uTime.value=mainGas.uniforms.uTime.value=time
  }
}
