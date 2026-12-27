import * as THREE from 'three'

const haze = `
  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const noise = `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float lineAt(float d, float halfWidth, float pixel){
    return 1.-smoothstep(halfWidth-pixel*.42,halfWidth+pixel*.58,d);
  }
`
// One material serves the instanced blocks and the lofted facades. Texture
// coordinates are in metres, so floor spacing survives setbacks and taper.
const glassVertex = `
  #include <fog_pars_vertex>
  attribute vec4 building;
  varying vec4 wall, design;
  varying vec3 face, world;
  #ifndef USE_INSTANCING
    attribute vec4 elevation;
  #endif
  void main() {
    design = building;
    #ifdef USE_INSTANCING
      vec4 p = instanceMatrix*vec4(position,1.);
      vec3 size = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      face = normalize(mat3(instanceMatrix)*normal);
      float width = abs(normal.x)>.5 ? size.z : size.x;
      wall = vec4(uv*vec2(width,size.y), width, size.y);
    #else
      vec4 p = vec4(position,1.);
      face = normal;
      wall = elevation;
    #endif
    world = p.xyz;
    vec4 mvPosition = viewMatrix*p;
    gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`
const glassFragment = `
  #include <fog_pars_fragment>
  uniform float sun, wet;
  varying vec4 wall, design;
  varying vec3 face, world;
  ${noise}
  vec3 trimColor(float t) {
    if(t<.23) return vec3(.19,.62,1.3);
    if(t<.43) return vec3(1.,.51,.18);
    if(t<.63) return vec3(.64,.87,1.);
    if(t<.78) return vec3(.38,.28,1.);
    if(t<.90) return vec3(1.,.12,.28);
    return vec3(.13,1.,.95);
  }
  void main() {
    vec2 p = wall.xy;
    vec2 px = max(fwidth(p),vec2(.04));
    float top = max(0.,wall.w-p.y);
    float h = clamp(p.y/max(wall.w,1.),0.,1.);
    float edge = min(p.x,wall.z-p.x);
    float s = design.x;
    float kind = design.y;
    float quality = design.w;
    float scale = .43+.57*quality;
    vec3 n = normalize(face);
    vec3 eye = normalize(cameraPosition-world);
    float facing = abs(dot(eye,n));
    float fres = (1.-facing)*(1.-facing);
    float lit = clamp(.58-.29*n.x-.24*n.z,0.,1.);
    vec3 accent = trimColor(design.z);
    vec3 sky = mix(vec3(.029,.053,.122),vec3(.34,.116,.085),sun);
    vec3 base = vec3(.004,.008,.021) + (.12+.38*h+.6*fres)*sky*(.16+.84*lit);
    base += (.18+.82*(1.-h))*(1.-h)*vec3(.035,.013,.012);
    vec3 col = base;
    if(abs(n.y)<.8){
      // Floors get a common tint and occupancy, then suites vary independently.
      float home = 1.-step(.5,kind);
      vec2 grid = vec2(3.1+1.3*home+.8*fract(s*.029),4.15-.8*home+.4*fract(s*.117));
      vec2 cell = p/max(grid,vec2(.1));
      vec2 suite = floor(cell);
      float room = hash(suite+vec2(s,71.));
      float floorRand = hash(vec2(s,suite.y));
      float office = hash(floor(suite*vec2(.32,1.))+vec2(s,42.));
      float tint = hash(vec2(19.,s));
      vec2 pad = vec2(.082+.135*home,.19+.035*home);
      vec2 pane = abs(fract(cell)-.5);
      vec2 aa = clamp(px/max(grid,vec2(.1))*.42,vec2(.003),vec2(.34));
      vec2 mask = 1.-smoothstep(.5-pad-aa,.5-pad+aa,pane);
      mask = mix(mask,1.-2.*pad,smoothstep(.33,1.25,aa*2.9));
      float glass = mask.x*mask.y;
      float suiteUse = hash(vec2(s,92.1));
      float power = step(.61+.19*(.54-suiteUse)-.09*quality+.08*sun, mix(office,room,.36+home*.63));
      power *= mix(.12,1.,step(.32-.11*quality,floorRand));
      power *= (.085+room*room*room*.94)*(.41+.85*suiteUse);
      float warmth = clamp(.72*tint + .44*home + .56*floorRand + .50*room - .51,0.,1.);
      vec3 lamp = mix(vec3(.34,.65,1.),vec3(1.,.61,.26),smoothstep(.25,.72,warmth));
      if(kind>6.5) lamp = mix(lamp,accent,.37);
      float intensity = (1.-.44*sun)*(.24+.64*quality)*(.56+.6*lit);
      col = base*(.67+.40*glass) + intensity*glass*lamp*power;
      float lumen = step(.75,room)*step(.82,floorRand);
      col += lumen*glass*vec3(.54,.39,.24)*intensity;
      float corner = lineAt(edge,.88,px.x);
      float crown = lineAt(top,1.55,px.y);
      if(kind<6.5){
        float stripe = lineAt(abs(fract(p.y*.067)-.5)*14.93,.48,px.y);
        float fin = lineAt(abs(fract(p.x*.081)-.5)*12.35,.55,px.x);
        float decor = 0.;
        if(kind>.5 && kind<1.5) decor = corner*.7+crown*.87;
        if(kind>1.5 && kind<2.5) decor = (.2+.37*h)*fin + crown + corner*.43;
        if(kind>2.5 && kind<3.5) decor = stripe*(.21+.46*h)+.7*crown;
        if(kind>3.5 && kind<4.5) decor = corner*.48 + step(.84,h)*(.33+stripe*.5)*fin + crown*1.1;
        if(kind>4.5 && kind<5.5) decor = .2*fin+.4*stripe*step(.76,h)+.7*corner*h;
        if(kind>5.5) decor = .25*fin + .58*stripe*step(.85,h);
        float luminous = .27+.73*step(.4,hash(vec2(129.,s)));
        col += accent*decor*intensity*scale*luminous;
        col += (.018+.06*fres)*accent*h*h*step(3.5,kind);
      } else if (kind<7.5) {
        // IFC's diagonal skin wraps through an integer number of diamonds.
        vec2 g = vec2(9.*p.x/max(1.,wall.z),p.y*.025);
        vec2 q = vec2(g.x+g.y,g.x-g.y);
        vec2 xy = abs(fract(q+.5)-.5);
        vec2 aa2 = max(fwidth(q),vec2(.001));
        vec2 band = 1.-smoothstep(.018-aa2*.44,.018+aa2*.44,xy);
        float diamond = max(band.x,band.y);
        vec2 glow = 1.-smoothstep(vec2(.02),vec2(.23),xy);
        float narrow = lineAt(abs(fract(p.x*.167)-.5)*5.99,.35,px.x);
        float joint = min(glow.x,glow.y);
        float seam = lineAt(abs(fract(p.y*.1)-.5)*10.,.28,px.y);
        col *= vec3(.35,.68,.94);
        col += (.09+.91*fres)*vec3(.024,.095,.24);
        col += vec3(.065,.126,.22)*(.36*narrow+seam*.46+.25*(glow.x+glow.y));
        col += vec3(.28,.79,1.24)*joint*.67;
        col += vec3(.24,.74,1.12)*diamond*(.54+.8*h+.33*lit);
        col += vec3(.06,.27,.85)*smoothstep(.89,.99,h)+vec3(1.,1.4,1.65)*crown;
      } else {
        float fin = lineAt(abs(fract(p.x*.137)-.5)*7.3,.51,px.x);
        col = col*vec3(.85,.76,.62)+vec3(.032,.016,.005)*lit;
        col += vec3(1.,.61,.22)*(fin*(.23+.6*h)+.89*corner+.96*crown);
      }
    } else {
      vec2 roof = floor(world.xz*.19);
      float grain = hash(roof);
      col = (.10+.29*grain)*sky + vec3(.007,.008,.014);
      col += vec3(.038,.041,.04)*step(.75,hash(floor(world.xz*.082)));
    }
    gl_FragColor = vec4(col,1.);
    ${haze}
  }
`
const landFragment = `
  #include <fog_pars_fragment>
  uniform float time, sun, wet;
  varying vec2 xz;
  ${noise}
  void main(){
    vec2 p = vec2(xz.x,xz.y< -500. ? -1065.-xz.y : xz.y+55.);
    vec2 tile = p*vec2(.00722891566,.0081300813);
    vec2 r = (fract(tile+.5)-.5)*vec2(138.33333,123.);
    float mainRoad = 1.-step(35.,abs(xz.x-830.));
    float avenue = step(xz.y,-500.)*(1.-step(35.,abs(abs(xz.x)-138.33)));
    float boulevard = max(mainRoad,avenue);
    float dx = abs(r.x)-6.*boulevard;
    vec2 px = max(fwidth(p),vec2(.05));
    float grain = hash(floor(xz*.4));
    float unlit = hash(floor(tile*vec2(2.7,2.3)));
    float texture1 = hash(floor(xz*.112));
    float lane = min(dx,abs(r.y));
    float lamps = max(lineAt(abs(dx-9.5),1.,px.x),lineAt(abs(abs(r.y)-9.5),.72,px.y));
    float crossStreet = step(abs(r.y),dx);
    float along = mix(p.y,p.x,crossStreet);
    float lateral = mix(r.x,r.y,crossStreet);
    float road = mix(dx,abs(r.y),crossStreet);
    float traffic = sign(lateral)*along+time*(9.+5.*boulevard);
    float cars = step(.63,hash(vec2(floor(traffic*.055),floor((lateral+120.)*.42))));
    vec3 asphalt = mix(vec3(.007,.013,.035),vec3(.056,.05,.058),sun);
    vec3 col = asphalt*(.9+.5*grain);
    col += vec3(.018,.012,.007)*exp(-.09*lane);
    col += lamps*(.03+.29*grain)*vec3(1.,.54,.24)*(.2+.8*unlit);
    col += lineAt(abs(road-3.),1.3,px.x+px.y*.2)*(.017+cars*.94)*mix(vec3(1.,.12,.031),vec3(.84,.88,.79),step(0.,lateral));
    col += vec3(.05,.028,.017)*exp(-.002*lane*lane)*(wet+.24);
    vec3 trees = (.34+grain*texture1)*vec3(.008,.038,.035);
    col = mix(col,trees,step(11.,lane)*step(.45,texture1)*.67);
    col *= .33+.67*unlit;
    if(xz.y< -1065. && abs(xz.x)<115. && p.y<1968.){
      // The central garden winds between pools, plazas and canopied paths.
      float y = p.y;
      float bend = 14.*sin(.011*y+.15)+12.*sin(.018*y-1.);
      float rel = p.x-bend;
      float path = abs(rel+16.*sin(.006*y));
      float border = abs(abs(p.x+8.*sin(y*.027))-102.);
      float foot = abs(rel+42.*sin(.019*y+.2));
      float stone = step(.23,texture1)*grain;
      float plaza = length(vec2(p.x*.72,(y-313.)*.98));
      float copy = abs(mod(y+.32*p.x,296.)-148.);
      float inPlaza = 1.-smoothstep(40.,65.,plaza);
      float terrace = lineAt(path,24.,px.x);
      float crossPath = lineAt(copy,6.,px.y);
      float gardens = 1.-lineAt(foot,4.,px.x);
      col = mix(trees,vec3(.072,.046,.026)*(.5+.76*stone),max(max(terrace,crossPath),inPlaza));
      col = mix(col,vec3(.155,.1,.054)*(.45+.85*texture1),1.-gardens);
      col += vec3(.72,.35,.097)*lineAt(border,1.6,px.x)*(.45+.55*grain);
      col += vec3(.71,.47,.21)*lineAt(abs(path-20.),1.55,px.x)*(.57+.43*texture1);
      col += vec3(.37,.19,.07)*lineAt(abs(copy-5.),1.75,px.y);
      col += vec3(.19,.085,.026)*exp(-.053*foot);
      col += vec3(.93,.45,.15)*lineAt(abs(plaza-57.),2.,px.x);
      vec2 waterQ = vec2(p.x-bend*.56,(y-127.)*.54);
      float swale = length(waterQ)-33.-8.*sin(y*.04);
      float basin = length(vec2(p.x+17.*sin(y*.021)+15.,(y-630.)*.21))-39.-6.*sin(y*.049);
      float water = min(swale,basin);
      float ripple = hash(floor(xz*vec2(.24,1.2)+vec2(.0,time*.64)));
      vec3 lake = vec3(.007,.05,.097)*(.57+.63*ripple);
      lake += vec3(.014,.15,.22)*exp(-abs(water)*.12)*(.18+.82*ripple);
      col = mix(col,lake,1.-smoothstep(-1.,1.,water));
      col += vec3(.56,.32,.13)*lineAt(abs(water),1.44,px.y)*texture1;
    }
    if(xz.y> -101. && length(xz)<117.){
      float d = length(xz);
      col = vec3(.042,.027,.042)*(.72+.6*grain);
      col += vec3(.55,.28,.14)*lineAt(abs(d-84.),.95,px.x);
      col += vec3(.2,.09,.04)*lineAt(abs(d-98.),2.,px.x);
    }
    gl_FragColor=vec4(col,1.);
    ${haze}
  }
`
const landVertex = `
  #include <fog_pars_vertex>
  varying vec2 xz;
  void main(){
    vec4 w = modelMatrix*vec4(position,1.);
    xz=w.xz;
    vec4 mvPosition = viewMatrix*w;
    gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`

type RGB = [number, number, number]
type Point = [number, number, number]
type Block = { x:number, z:number, w:number, d:number, bottom:number, h:number, kind:number, shade:number, quality:number, angle:number }
const Y = 2.5
const axis = 830/6
const silver: RGB = [.62,1.04,1.38]
const bronze: RGB = [1.35,.69,.19]
const ivory: RGB = [1.24,1.06,.69]

export function createCity(scene:THREE.Scene) {
  let seed = 809053
  const rnd = () => (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  function material(vertexShader:string,fragmentShader:string){
    return new THREE.ShaderMaterial({
      vertexShader,fragmentShader,
      fog:true, uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,
        {time:{value:0}, sun:{value:0}, wet:{value:0}}])
    })
  }
  const glass = material(glassVertex,glassFragment)
  const land = material(landVertex,landFragment)
  const floor = new THREE.PlaneGeometry(25000,11000).rotateX(-Math.PI/2)
  for(const z of [5400,-6520]){
    const bank = new THREE.Mesh(floor,land)
    bank.position.set(0,Y,z)
    scene.add(bank)
  }

  const blocks: Block[] = []
  const lights: THREE.Matrix4[] = [], colors: THREE.Color[] = []
  const obj = new THREE.Object3D()
  function box(x:number,y:number,z:number,w:number,h:number,d:number,rgb:RGB,rot=0) {
    obj.rotation.set(0,rot,0)
    obj.position.set(x,y,z)
    obj.scale.set(w,h,d)
    obj.updateMatrix()
    lights.push(obj.matrix.clone())
    colors.push(new THREE.Color(...rgb))
  }
  const up = new THREE.Vector3(0,1,0)
  function beam(a:Point,b:Point,width:number,rgb:RGB) {
    const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    obj.position.set(...a).addScaledVector(dir,.5)
    obj.scale.set(width,dir.length(),width)
    obj.quaternion.setFromUnitVectors(up,dir.normalize())
    obj.updateMatrix()
    lights.push(obj.matrix.clone())
    colors.push(new THREE.Color(...rgb))
  }
  function block(x:number,z:number,w:number,d:number,bottom:number,h:number,kind:number,shade:number,quality:number,angle=0) {
    blocks.push({x,z,w,d,bottom,h,kind,shade,quality,angle})
  }
  // Combine all unusual facades into a single draw. Link each pair of
  // levels with a continuous strip, closing the UV seam at the rear.
  const xyz:number[]=[], surface:number[]=[], data:number[]=[], indices:number[]=[]
  type Ring = Point[]
  function loft(levels:Ring[],height:number,kind:number,shade:number,perimeter:number,continuous=true,quality=1){
    const s = 40+rnd()*900
    for(let i=1;i<levels.length;i++){
      const lo = levels[i-1],hi=levels[i]
      for(let j=0;j<lo.length;j++){
        const next=(j+1)%lo.length
        const base=xyz.length/3
        const a = continuous ? j*perimeter/lo.length : 0
        const b = continuous ? (j+1)*perimeter/lo.length : Math.hypot(lo[next][0]-lo[j][0],lo[next][2]-lo[j][2])
        for(const [k,q] of [lo[j],hi[j],hi[next],lo[next]].entries()){
          xyz.push(...q)
          surface.push(k>1?b:a,q[1]-Y,continuous?perimeter:b,height)
          data.push(s,kind,shade,quality)
        }
        indices.push(base,base+1,base+2,base,base+2,base+3)
      }
    }
    const ring=levels[levels.length-1]
    const base=xyz.length/3
    for(const q of ring) {
      xyz.push(...q)
      surface.push(q[0],q[2],100,height)
      data.push(s,kind,shade,quality)
    }
    for(let i=1;i<ring.length-1;i++)indices.push(base,base+i+1,base+i)
  }
  function outline(ring:Ring,w:number,rgb:RGB){
    ring.forEach((v,i)=>beam(v,ring[(i+1)%ring.length],w,rgb))
  }
  // Guangzhou International Finance Center, a lightly convex rounded
  // triangle whose three edges recede towards the sky lobby.
  function ifcRing(y:number,inset=1):Ring{
    const t=y/438
    return Array.from({length:54},(_,i):Point=>{
      const a=i/54*2*Math.PI+.59
      const r=62*inset*(1+.11*Math.sin(t*Math.PI)-.23*t*t)*(1+.095*Math.cos(3*a+.3))
      return [-340+r*Math.cos(a),Y+y,-1410+r*Math.sin(a)]
    })
  }
  const ifc = [0,45,95,151,202,265,321,373,408,432].map(h=>ifcRing(h))
  loft(ifc,432,7,.13,360)
  outline(ifcRing(432),2.1,silver)
  outline(ifcRing(436,.96),1.6,[.65,1.66,2.1])
  outline(ifcRing(409),1.15,[.25,.78,1.29])
  outline(ifcRing(166),1.08,silver)
  outline(ifcRing(318),1.08,silver)
  box(-340,Y+434,-1410,41,7,48,[.04,.18,.38])

  // CTF: four interlocking shafts. Chamfered corners, strong illuminated
  // piers and a thin folded lantern on each of the setback roofs.
  function octagon(x:number,z:number,y:number,w:number,d:number,c:number):Ring{
    const a=w*.5,b=d*.5
    return [[x-a+c,y,z-b],[x+a-c,y,z-b],[x+a,y,z-b+c],[x+a,y,z+b-c],[x+a-c,y,z+b],[x-a+c,y,z+b],[x-a,y,z+b-c],[x-a,y,z-b+c]]
  }
  let bottom=Y
  for(const [x,z,height,w,d] of [[333,-1475,178,109,99],[339,-1478,284,97,93],[334,-1482,382,87,85],[341,-1487,468,73,75],[337,-1494,520,65,61]]){
    const lo=octagon(x,z,bottom,w,d,7)
    const hi=octagon(x,z,Y+height,w,d,7)
    loft([lo,hi],height,8,.35,1,false)
    for(let i=0;i<8;i++)beam(lo[i],hi[i],1.45,ivory)
    outline(hi,2.45,bronze)
    outline(octagon(x,z,Y+height-5,w+.8,d+.8,7),1.08,ivory)
    bottom=Y+height
  }
  box(337,Y+524,-1494,55,8,52,[.61,.35,.15])
  for(let i=0;i<13;i++)box(309+i*4.68,Y+521,-1466,.98,17,1.1,ivory)
  outline(octagon(337,-1494,Y+529,59,57,4),2.2,ivory)

  // Each road block gets its own lot plan, podium, occupied floors, and
  // lit crown parapet. Outside the river districts the density falls away.
  const landmarks = new Map<string,number>([
    ['3,1',211],['4,2',315],['5,2',257],['3,3',188],['6,1',203],['8,2',269],['10,1',204],
    ['12,3',302],['13,4',256],['15,2',210],['21,4',293],['23,5',248],
    ['-3,2',158],['-2,4',220],['-1,3',139],['-4,2',119],['-3,6',183]
  ])
  function beacon(x:number,y:number,z:number,extra:number) {
    box(x,y+extra*.5,z,1.04,extra,1.04,[.11,.16,.28])
    box(x,y+extra,z,1.85,1.85,1.85,[3.2,.027,.014])
  }
  function lot(x:number,z:number,w:number,d:number,height:number,quality:number,prime:boolean){
    const commercial=height>122 || prime
    const style=!commercial && rnd()<.5 ? 0 : 1+Math.floor(rnd()*6)
    const shade=rnd()*.92
    const angle=rnd()<.84 ? 0 : (rnd()-.5)*.49
    const near=quality>.53
    const h=height
    const penthouse = near && h>54
    const mid=h*(.57+rnd()*.30)
    const inset=prime||commercial&&rnd()<.41
    const prismatic = prime&&rnd()<.45
    if(prismatic){
      const size=w*.48
      const silhouette:Ring[]=[]
      const radius=[1,1,.85]
      for(const [k,y] of [0,h*.68,h].entries()){
        silhouette.push(Array.from({length:14},(_,j):Point=>{
          const a=j/14*Math.PI*2
          return [x+Math.cos(a)*size*radius[k],Y+y+(k==2?10*Math.sin(a):0),z+Math.sin(a)*d*.52*radius[k]]
        }))
      }
      loft(silhouette,h,5,shade,Math.PI*w,true,quality)
      outline(silhouette[2],1.24,shade<.33 ? silver : ivory)
      const lantern = silhouette[2].map(([a,b,c]):Point=>[x+(a-x)*.7,b+2,z+(c-z)*.7])
      const under = lantern.map(([a,b,c]):Point=>[a,b-11,c])
      loft([under,lantern],h+2,4,shade,Math.PI*w*.6,true,quality)
      outline(lantern,.8,[.19,.32,.49])
      if(shade>.52)beacon(x,Y+h+2,z,23)
      for(let j=0;j<14;j+=2){
        beam(silhouette[0][j],silhouette[1][j],.92,shade<.33?silver:bronze)
        beam(silhouette[1][j],silhouette[2][j],.92,shade<.33?silver:bronze)
      }
      return
    }
    block(x,z,w,d,Y,inset?mid:h,style,shade,quality,angle)
    if(inset)block(x+(rnd()-.5)*.14*w,z,w*.81,d*.82,Y+mid,h-mid,style,shade,quality,angle)
    if(penthouse){
      const top=5+rnd()*7
      box(x,Y+h+top*.5,z,w*.45,top,d*.47,[.016,.025,.048],angle)
      if(commercial && rnd()<.55)box(x,Y+h+top,z,w*.46,.94,d*.48,shade<.38?silver:bronze,angle)
      if(near && rnd()<.54)box(x+w*.29,Y+h+1.6,z,w*.09,3,d*.46,[.037,.049,.067],angle)
      if(quality>.75){
        const side = inset?.24:.33
        for(let r=-1;r<=1;r+=2){
          const u=x+r*side*w*Math.cos(angle),v=z-r*side*w*Math.sin(angle)
          box(u,Y+h+2.25,v,3.2,4.5,d*.31,[.045,.046,.066],angle)
          box(u,Y+h+4.85,v,3.34,.7,d*.26,[.072,.074,.088],angle)
        }
        box(x-w*.085,Y+h+top+1.4,z,w*.13,2.8,d*.32,[.048,.052,.074],angle)
      }
      if(commercial && (rnd()<.27||prime)){
        beacon(x,Y+h+top,z,prime?27:4+rnd()*10)
        if(prime)beacon(x+w*.13,Y+h+top,z,15)
      }
    }
    if(near&&commercial && w>50){
      block(x,z,Math.min(w*1.35,105),Math.min(89,d*1.32),Y,12+rnd()*12,3,shade,quality,angle)
    }
  }
  for(const north of [false,true]){
    for(let j=0;j<56;j++)for(let i=-54;i<54;i++){
      const x=(i+.5)*axis, z=north?-1065-(j+.5)*123:-55+(j+.5)*123
      const dist=Math.hypot(x,j*123)
      if(dist>7600 || (dist>2900&&rnd()<.44) || (dist>4500&&rnd()<.52)) continue
      if(north && (Math.abs(x)<138&&j<16 || Math.abs(x)<520&&j<5))continue
      if(!north && Math.hypot(x,z)<143)continue
      const key=i+','+j
      const peak = north ? 0 : landmarks.get(key)
      const quality = Math.max(.18,Math.min(.94,1.03-dist*.00017)) * (dist>2900?.75:1)
      const near = dist<2500
      const high = north
        ? 36+243*Math.exp(-Math.abs(Math.abs(x)-470)*.00092-j*.027)
        : 17+143*Math.exp(-Math.abs(x-1080)*.00049-j*.021)
      const valley=!north&&Math.abs(x-.8*z)<255
      let budget=high*(.43+.75*rnd())
      if(valley)budget*=.47
      if(j===0)budget*=.56
      if(dist>2650)budget=44+152*rnd()
      if(!peak && near && rnd()<.11) continue
      if(peak || budget>116&&rnd()<.64 || !near){
        const w=peak ? 66+rnd()*15 : 45+rnd()*39
        lot(x+(rnd()-.5)*13,z+(rnd()-.5)*14,w,54+rnd()*26,peak||budget,quality,!!peak)
        if(near && w<70)block(x-46,z,16,79,Y,11+rnd()*24,0,.24,quality)
      } else {
        const col=rnd()<.53?2:1, row=col===1||rnd()<.46?2:1
        for(let l=0;l<col;l++)for(let k=0;k<row;k++){
          const a=x+(l-(col-1)*.5)*55+(rnd()-.5)*8
          const b=z+(k-(row-1)*.5)*48+(rnd()-.5)*7
          const w=(col===2?34:73)+rnd()*10
          const d=(row===2?28:66)+rnd()*10
          lot(a,b,w,d,(.32+.68*rnd())*budget+8,quality,false)
        }
      }
    }
  }
  // Twin river stones of the opera house. Oblique tessellation breaks up
  // the roof plane and continues down across the glazed foyer.
  const rockPositions:number[]=[], rockColors:number[]=[]
  function facet(a:Point,b:Point,c:Point,color:RGB){
    rockPositions.push(...a,...b,...c)
    rockColors.push(...color,...color,...color)
  }
  function opera(x:number,z:number,r:number,depth:number,high:number) {
    const ring=(scale:number,h:number,twist:number):Ring=>Array.from({length:9},(_,j):Point=>{
      const a=twist+2*Math.PI*j/9
      return [x+r*scale*(Math.cos(a)+.11*Math.sin(2*a))-.15*h, Y+h*(1+.19*Math.cos(a+.7)), z+depth*scale*Math.sin(a)]
    })
    const sections=[ring(.81,0,.03),ring(1,high*.42,.23),ring(.68,high*.82,0)]
    const tip:Point=[x-r*.37,Y+high,z-depth*.13]
    for(let i=0;i<9;i++){
      const j=(i+1)%9
      const [a,b,c]=sections
      const glassTone:RGB=[.045,.072,.1],roof:RGB=[.079,.095,.154]
      facet(a[i],a[j],b[i],glassTone)
      facet(a[j],b[j],b[i],i%2?[.35,.20,.09]:[.033,.071,.18])
      facet(b[i],b[j],c[j],roof)
      facet(b[i],c[j],c[i],[.13,.155,.24])
      facet(c[i],c[j],tip,i%2?roof:[.105,.118,.19])
      beam(a[j],b[i],.98,ivory)
      for(let k=1;k<5;k++){
        const f=k/5
        const q:Point=[a[i][0]*(1-f)+a[j][0]*f,Y,a[i][2]*(1-f)+a[j][2]*f]
        const w:Point=[b[i][0]*(1-f)+b[j][0]*f,b[i][1]*(1-f)+b[j][1]*f,b[i][2]*(1-f)+b[j][2]*f]
        beam(q,w,.84,[.57,.33,.12])
      }
      beam(b[i],c[j],.84,silver)
      beam(b[i],c[i],1.04,silver)
      beam(c[i],tip,.84,silver)
    }
    for(const ring of sections)outline(ring,1.4,silver)
  }
  opera(-350,-1164,92,64,57)
  opera(-209,-1212,46,33,33)
  const rock=new THREE.BufferGeometry()
  rock.setAttribute('position',new THREE.Float32BufferAttribute(rockPositions,3))
  rock.setAttribute('color',new THREE.Float32BufferAttribute(rockColors,3))
  scene.add(new THREE.Mesh(rock,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true})))
  // Guangdong Museum's carved red box, suspended above the podium.
  box(323,11,-1179,100,18,73,[.18,.055,.021])
  box(323,32,-1179,154,33,100,[.061,.046,.054])
  box(323,16,-1179,155,1.44,101,[.49,.22,.047])
  box(323,48,-1179,155,1.07,101,[.25,.082,.032])
  box(323,49,-1179,82,2.5,50,[.084,.06,.059])
  for(let i=0;i<18;i++){
    const x=257+7.7*i,z=-1139-(i%10)*8
    box(x,48.8,-1179,2,1.1,94,[.119,.098,.093])
    box(x+1.5,24+rnd()*17,-1128,2.5+rnd()*4,2+rnd()*12,2.4,[.72,.068,.019])
    box(245,23+rnd()*16,z,3.8,3+rnd()*8,2+rnd()*7,[.56,.045,.009])
    if(i%3!==1)box(x,27+rnd()*12,-1126,9+rnd()*6,1.4,2,[.74,.164,.043])
  }
  // Low banyan canopies and the clusters of uplights beneath them.
  const grove: THREE.Matrix4[] = [], leaves: THREE.Color[] = []
  function tree(x:number,z:number,r:number){
    obj.position.set(x,Y+1+r*.86,z)
    obj.rotation.set(rnd()*.56,rnd()*3.14,rnd()*.31)
    obj.scale.set(1.23*r,r*.93,r)
    obj.updateMatrix()
    grove.push(obj.matrix.clone())
    const k=.3+.95*rnd()
    leaves.push(new THREE.Color(.009*k,.037*k,.029*k))
    if(rnd()<.17)box(x+r*.75,Y+2.3,z,1.4,2.1,1.4,[1.33,.61,.13])
  }
  const bend=(d:number)=>14*Math.sin(.011*d+.15)+12*Math.sin(.018*d-1.)
  for(const sign of [-1,1]){
    for(let i=0;i<115;i++){
      const d=14+i*16.75,z=-1065-d
      const x=sign*102-8*Math.sin(d*.027)
      box(x,Y+3.6,z,1.51,2,1.51,ivory)
      if(i%2===0)box(sign*117,Y+3.5,z,1.24,5,1.24,[.57,.29,.09])
      const avenue=sign*20+bend(d)-16*Math.sin(.006*d)
      if(d<55 || d>187&&d<460 || d>824)box(avenue,Y+1.6,z,1.52,2.7,1.52,[.9,.45,.12])
      for(let j=0;j<3;j++){
        const a=sign*(64+rnd()*36)
        const q=z+(rnd()-.5)*13
        if(Math.abs((d+.32*a)%296-148)>14)tree(a,q,3.9+5.1*rnd())
      }
    }
    for(const z of [-1310,-1571]){
      block(sign*207,z,78,70,Y,z===-1310?47:93,3,sign<0?.12:.35,.93)
      block(sign*457,z,67,67,Y,z===-1310?112:168,1,sign<0?.14:.24,.92)
    }
    for(let i=0;i<250;i++){
      const a=sign*(155+360*rnd()),z=-1072-rnd()*452
      if(Math.abs(Math.abs(a)-340)<72&&z< -1320)continue
      if(z> -1250&&Math.abs(a)<447&&Math.abs(a)>184&&z< -1102)continue
      tree(a,z,3.4+4.8*rnd())
    }
    for(let i=0;i<35;i++){
      const x=sign*(161+i*10),z=-1088+5*Math.sin(i*.3)
      box(x,Y+2,z,1.7,3.1,1.7,ivory)
    }
    for(const z of [-1120,-1260,-1370]){
      box(sign*180,Y+3.2,z,50,6.4,14,[.06,.065,.076])
      box(sign*180,Y+6.6,z,51,.9,15,[.48,.19,.055])
    }
  }
  // Broad stepped plaza and three staggered ranks of illuminated jets.
  for(let i=0;i<5;i++)box(0,Y+.25+i*.25,-1090-i*3,88,.48,2.95,[.14,.098,.057])
  for(let i=0;i<32;i++){
    const t=i*Math.PI/16
    const x=6+20*Math.cos(t),z=-1185+29*Math.sin(t)
    const h=3+3.5*(1+Math.sin(t*4))
    box(x,Y+h*.5,z,.82,h,.82,[.26,.76,.95])
    box(x,Y+.7,z,2.1,.9,2.1,[.65,1.1,1.5])
  }
  for(let i=0;i<38;i++){
    const x=3+12*(rnd()-.5),z=-1185+12*(rnd()-.5)
    const h=16+rnd()*12-Math.abs(x-3)*1.91
    box(x,Y+h*.5,z,.71,h,.71,[.43,.72,.89])
  }
  for(const z of [-1438,-1646,-1894,-2144]){
    for(let i=-6;i<6;i++){
      const h=6+.36*(36-i*i)
      box(i*7,Y+h*.5,z,4.9,h,5.5,[.067,.108,.155])
      box(i*7,Y+h+.3,z,5.5,.92,6.4,[.74,.53,.28])
    }
  }
  // Smaller road-side groups break the bare grid where a site has no
  // tall buildings. They stay clear of the main bridge and plaza.
  for(let i=0;i<274;i++){
    const x=(Math.floor(32*rnd())-16)*axis+(rnd()<.5?-15:15)
    const z=rnd()<.5?-1100-1040*rnd():1160*rnd()
    if(Math.abs(x)<143 || Math.abs(x-830)<34 || z< -1000 && Math.abs(x)<520)continue
    for(let j=0;j<5;j++) tree(x+7*(rnd()-.5),z-j*9,4.6+4.4*rnd())
  }
  const plant = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial(),grove.length)
  grove.forEach((v,i)=>{plant.setMatrixAt(i,v);plant.setColorAt(i,leaves[i])})
  scene.add(plant)
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
  geo.setAttribute('elevation',new THREE.Float32BufferAttribute(surface,4))
  geo.setAttribute('building',new THREE.Float32BufferAttribute(data,4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  scene.add(new THREE.Mesh(geo,glass))
  const cube=new THREE.BoxGeometry(1,1,1)
  const trim=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial(),lights.length)
  lights.forEach((v,i)=>{trim.setMatrixAt(i,v);trim.setColorAt(i,colors[i])})
  scene.add(trim)
  const stock = new THREE.BoxGeometry(1,1,1)
  const city = new THREE.InstancedMesh(stock,glass,blocks.length)
  const design=new Float32Array(blocks.length*4)
  blocks.forEach(({x,z,w,d,bottom,h,kind,shade,quality,angle},i)=>{
    obj.position.set(x,bottom+h*.5,z)
    obj.rotation.set(0,angle,0)
    obj.scale.set(w,h,d)
    obj.updateMatrix()
    city.setMatrixAt(i,obj.matrix)
    design.set([12+rnd()*791,kind,shade,quality],i*4)
  })
  stock.setAttribute('building',new THREE.InstancedBufferAttribute(design,4))
  scene.add(city)
  return {
    update(time:number,_heroState:number,mood:number){
      for(const m of [glass,land]){
        m.uniforms.time.value=time
        m.uniforms.sun.value=mood===1?1:0
        m.uniforms.wet.value=mood===2?1:0
      }
    }
  }
}
