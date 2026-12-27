import * as T from 'three'

// The curtains are folded sheets at optical infinity. Project just the camera
// rotation, including when the renderer draws a second, mirrored viewpoint.
const farVertex = `
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * ray, 1.);
  gl_Position.z = gl_Position.w;
`
const outColor = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const shared = `
  uniform float clockS, state, mood;
  uniform sampler2D grain;
  float noise2d(vec2 p){ return texture2D(grain,p).r; }
  float windowed(float a, float b, float c, float d) {
    return smoothstep(a,b,state) * (1. - smoothstep(c,d,state));
  }
`
const atmosphere = `
  varying vec3 eye;
  ${shared}
  float vapour(vec2 p) {
    vec2 drift = vec2(clockS * .00019, 0.);
    return .51*noise2d(p+drift) + .26*noise2d(p*2.71+drift*.81) +
      .15*noise2d(p*6.13 + drift*.55) + .08*noise2d(p*13.04);
  }
  void main() {
    vec3 n = normalize(eye);
    float y = max(0., n.y);
    vec2 p = n.xz / max(.028, y + .028);
    vec2 uvCloud = p * vec2(.0041,.009);
    float clouds = vapour(uvCloud + .008 * vapour(uvCloud*.52));
    float wisp = (smoothstep(.39,.89,clouds) - .24) * exp(-1.55 * y);
    vec3 sky;
    if(mood > 1.5) {
      vec3 sun = normalize(vec3(-.53,.173,-1.));
      float r = length(n - sun);
      float above = smoothstep(.064,.464, y);
      sky = mix(vec3(1.26,.448,.181), vec3(.172,.186,.47), above);
      sky = mix(sky, vec3(.115,.225,.50), smoothstep(.3,.76, y));
      sky += vec3(.49,.059,.025) * exp(-53. * (y-.205)*(y-.205));
      sky += vec3(1.2,.403,.126) * wisp + .11 * (clouds-.5);
      sky += vec3(1.16,.50,.094) * exp(-8.3*r) + vec3(1.38,.81,.25) * exp(-34.*r);
      sky += vec3(8.,6.,4.) * (1. - smoothstep(.019,.021,r));
      sky = mix(vec3(1.13,.619,.49),sky,smoothstep(-.06,.11,n.y));
    } else {
      float warm = step(.5,mood);
      vec3 air = mix(vec3(.018,.068,.20),vec3(.132,.026,.069),warm);
      vec3 dusk = mix(vec3(.007,.014,.056),vec3(.024,.011,.044),warm);
      vec3 city = mix(vec3(.089,.096,.178),vec3(.152,.081,.089),warm);
      sky = mix(vec3(.004,.006,.022), dusk, exp(-1.95*y));
      sky += air * exp(-7.8*y) + city * exp(-20.*y);
      sky += vec3(.012,.021,.04) * wisp * smoothstep(.018,.12,y);
      sky += vec3(.06,.03,.10) * exp(-11.*y) * (.5+.5*sin(5.*n.x + n.z));
      sky += vec3(.012,.015,.02) * smoothstep(.47,.75,clouds) * smoothstep(.02,.11,y) *
        exp(-17.*abs(n.y - .089 + .1 * n.x));
    }
    sky += (noise2d(gl_FragCoord.xy * .001953125) - .5) * .0022;
    gl_FragColor=vec4(max(sky, vec3(.0001)),1.);
    ${outColor}
  }
`

const auroraVertex = `
  ${shared}
  varying vec2 sheet;
  varying float fold, shade;
  void main() {
    float layer = position.z;
    float t = clockS*.116 + layer * 3.42;
    float u = position.x;
    float v = position.y;
    float bend = .28*sin(4.*u + t*.3) + .14*cos(6.*u-t*.44);
    float f = u + .034*sin(u*10.+bend + .62*t)
        + .007*sin(u*23.-.64*t) + .003*sin(u*37.+1.6*t);
    float r = 1.07 + .31*sin(5.*u + t*.43) + .19*cos(9.*u-.71*t)
        + .097*sin(16.*u+t*.84) + .027*cos(31.*u-.55*t);
    float h = mix(.231,.30,layer);
    float top = v*(.51 + .14*sin(3.*u - t));
    vec3 ray = vec3(sin(f)*r + top*.23, h + top, -cos(f)*r + top*.075);
    sheet = vec2(u, v);
    shade = (.63+.32*cos(5.*u-.52*t) + .11*sin(17.*u+t*.37)) * (1.-.63*layer);
    fold = .5+.5*sin(5.*u + t*.72);
    ${farVertex}
  }
`
const auroraFragment = `
  ${shared}
  varying vec2 sheet;
  varying float fold, shade;
  void main() {
    float u=sheet.x;
    float v=sheet.y;
    vec2 flow = vec2(sin(u),cos(u))*.36 + clockS*vec2(.0013,.005);
    float broad = noise2d(flow*.31);
    float ripple = noise2d(flow*1.4);
    float fine = noise2d(flow*4.3);
    float edge = .023*broad + .014*ripple - .008;
    float height = max(0., v - edge);
    float mask = smoothstep(0.,.049, v - edge);
    mask *= 1.-.78*smoothstep(.003,.012,fwidth(u));
    float light = exp(-4.8*height) * (1. - smoothstep(.66,1., v));
    float bands = (.31 + .81*broad) * (.56 + .77*ripple) * (.67+.57*fine);
    bands = mix(bands, bands*bands, smoothstep(.02,.44,height));
    float show = .65 + windowed(.12,.37,.52,.82)*.47;
    vec3 base = mix(vec3(.003,.353,.135), vec3(.012,.201,.338),fold*.75 + height*.28);
    vec3 high = mix(vec3(.187,.028,.543), vec3(.177,.047,.495),fold);
    if(mood>.5) {
      base=mix(vec3(.315,.059,.045),vec3(.35,.211,.049), fold);
      high=vec3(.23,.029,.105);
      show*=.68;
    } else {
      float glint = windowed(.17,.33,.46,.56) * smoothstep(.72,1.,fold) *.58;
      base = mix(base,vec3(.34,.275,.115),glint);
    }
    vec3 colour = mix(base, high, smoothstep(.026,.383,height));
    gl_FragColor = vec4(colour * (show * mask * light * shade * bands * 2.25), 1.);
    ${outColor}
  }
`
const starsVertex = `
  ${shared}
  varying float power;
  void main() {
    vec3 ray = position;
    power = uv.x * (.72 + .28*sin(uv.y*320. + clockS*1.7));
    power *= smoothstep(.018,.22,ray.y);
    gl_PointSize = 2.2 + 10.*uv.x*uv.x;
    ${farVertex}
  }
`
const starsFragment = `
  varying float power;
  void main(){
    vec2 q = abs(gl_PointCoord*2.-1.);
    float r2 = dot(q,q);
    float flare = exp(-5.*length(q)) * (exp(-35.*q.x)+exp(-35.*q.y));
    float core = exp(-r2*(3.8+36.*power));
    gl_FragColor=vec4(vec3(.68,.86,1.22)*(core+flare)*power*1.35, 1.);
    ${outColor}
  }
`

const beamsVertex = `
  ${shared}
  varying vec2 shaft;
  void main() {
    float i = position.y;
    float left = sign(position.x);
    float phase = .46*clockS + .3*i + left * .55;
    float yaw = left*(.55*sin(phase) + .325*(i-1.) + .14);
    vec3 axis = normalize(vec3(yaw, 1., -.26+.26*cos(.31*clockS+i)));
    vec3 origin = vec3(position.x, 2., position.z);
    vec3 normal = cross(axis,cameraPosition - origin);
    normal *= inversesqrt(max(1e-5, dot(normal,normal)));
    vec3 p = origin + 98.*axis*uv.y + normal*uv.x*(.26+uv.y*6.1);
    shaft = vec2(uv.x*(.26+uv.y*6.1),uv.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
  }
`
const beamsFragment = `
  ${shared}
  varying vec2 shaft;
  void main(){
    float x = shaft.x / max(.26,.26+6.1*shaft.y);
    float f = exp(-5.5*x*x) * exp(-3.8*shaft.y) * (1.-smoothstep(.56,1.,shaft.y));
    f *= .52 + .86*(1.-smoothstep(.12,.25,state)) + .86*smoothstep(.92,1.,state);
    vec3 tint = mood>.5 ? vec3(.58,.29,.11) : vec3(.145,.32,.57);
    gl_FragColor=vec4(tint * f,1.);
    ${outColor}
  }
`

// The choreography is shared with audio.ts. The screen-space design coordinates
// are converted once into world coordinates behind the park for all cameras.
const shells = [
  // start, x, y, radius, depth, palette, snowflake
  [.502, 468, 158, 118, 351, 0, 1], [.526, 821, 158, 85, 293, 2, 0],
  [.551,1310, 193, 95, 340, 1, 0], [.579, 302, 195, 54, 370, 1, 1],
  [.588, 862, 114, 89, 314, 1, 1], [.603, 495, 158,124, 331, 0, 0],
  [.613, 159, 226, 88, 329, 2, 0], [.625,1348, 147, 94, 380, 0, 0],
  [.657, 533, 138, 87, 346, 2, 0], [.669, 829, 202, 68, 331, 0, 0],
  [.687,1166, 99, 88, 448, 1, 1], [.704, 174, 221, 83, 291, 0, 0],
  [.730,1324, 173,103, 364, 2, 0], [.741, 881, 105, 91, 320, 0, 1],
  [.754, 298, 187, 91, 289, 1, 1], [.772, 489, 144,117, 341, 0, 0],
  [.797,1224, 117,101, 420, 0, 0]
]
const shellsVertex = `
  ${shared}
  attribute vec3 path;
  attribute vec4 shell; // time, palette, lifetime, phase
  attribute vec4 spark; // tail offset, class, decay, angular diameter
  varying vec3 pigment;
  varying float type;
  void main() {
    float age = 32.*(state - shell.x);
    float seed = shell.w;
    type = spark.y;
    float travel = age - spark.x * spark.z;
    float life = shell.z;
    bool rocket = type == 3.;
    if((!rocket && (travel<0. || travel>life)) ||
        (rocket && (travel< -1.28 || travel>0.))){
      gl_Position = vec4(2.,2.,2.,1.);
      gl_PointSize=1.;
      return;
    }
    float a = max(travel,0.);
    float spread = 1.-exp(-2.38*a);
    float fall = a*a;
    vec3 offset = path * spread;
    offset.y -= fall * (type==1. ? 1.12 : 2.16);
    float twinkle = .66+.34*sin(17.*a + seed*237.);
    float live = (1.-smoothstep(life*.41,life,a)) * (1. - smoothstep(.902,.997,state));
    float light = live;
    float size = spark.w;
    if(type == 5.) {
      offset.y += a * a * (.74 + seed*.88) - seed*a*3.2;
      offset.x += a*(.5+seed*.36) + sin(seed*21.+a*2.)*.22;
      light *= (.23 + 3.2*twinkle*twinkle*twinkle) * smoothstep(1.10,2.58,a);
    } else if(type == 2.) {
      offset.y -= a*(seed+2.) + fall*(seed*.56-.94);
      offset.x += sin(seed*31. + a*3.)*a*.42;
      light *= (.11+twinkle*twinkle*1.8) * smoothstep(.27,.85,a);
    } else if(rocket) {
      offset = vec3(-travel*4., travel*82.+travel*travel*12.,0.);
      light = smoothstep(-1.28,-1.,travel);
    } else if(type==4.) {
      offset = vec3(0.);
      size *= .52 + spread*.55;
    } else {
      light *= (.61+twinkle*.8) * (1.+exp(-4.3*a)*.68);
    }
    vec3 gold = vec3(2.7,1.08,.173);
    vec3 red = vec3(2.9,.083,.155);
    vec3 blue = vec3(.136,.77,2.7);
    vec3 c = shell.y<.5 ? gold : (shell.y<1.5 ? blue : red);
    if(mood>.5) c = shell.y<.5 ? gold : red;
    if(type==2. || type==5.) c = mix(gold,vec3(.66,1.47,2.72),smoothstep(.23,.81,seed));
    if(mood>1.5) c = mix(vec3(1.9,.91,.36),vec3(1.37,1.73,2.2),seed);
    if(rocket) c=gold;
    float tip = exp(-spark.x*13.) * (.087+.225*seed);
    if(type==1.) tip = tip*.74 + .045;
    if(type==4.) tip=0.;
    c = mix(c, vec3(1.62,1.9,2.3), tip);
    pigment = c * light * exp(-spark.x*2.57) * (mood>1.5?.53:1.);
    vec4 vp = viewMatrix * vec4(position + offset,1.);
    gl_Position = projectionMatrix * vp;
    gl_PointSize = clamp(size * 337. / max(1.,-vp.z), 1., type==4.? 250.:20.);
  }
`
const shellsFragment = `
  varying vec3 pigment;
  varying float type;
  void main(){
    vec2 uv = abs(gl_PointCoord*2.-1.);
    float r2 = dot(uv,uv);
    float core = exp(-r2*8.5) + .091*exp(-r2*3.25);
    if(type==4.) core=exp(-r2*5.)*.047;
    gl_FragColor = vec4(pigment*core,1.);
    ${outColor}
  }
`

export function makeSky(scene:T.Scene) {
  let seed = 381922
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const pixels = new Uint8Array(512*512)
  for(let i=0;i<pixels.length;i++) pixels[i]=random()*256
  const texture = new T.DataTexture(pixels,512,512,T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  const uniforms = {clockS:{value:0},mood:{value:0},state:{value:0},grain:{value:texture}}
  function attach(geometry:T.BufferGeometry,vertexShader:string,fragmentShader:string,
                  order:number,points=false,solid=false) {
    const mat = new T.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, side:T.DoubleSide, depthWrite:false,
      transparent:!solid, blending:solid ? T.NoBlending : T.AdditiveBlending
    })
    mat.forceSinglePass = true
    const object = points ? new T.Points(geometry,mat) : new T.Mesh(geometry,mat)
    object.frustumCulled=false
    object.renderOrder=order
    scene.add(object)
    return object
  }
  attach(new T.BoxGeometry(),`varying vec3 eye; void main(){
    eye=position; vec3 ray=position;
    ${farVertex}
  }`,atmosphere,999,false,true)

  const starPos:number[]=[], starUv:number[]=[]
  for(let i=0;i<6200;i++){
    const a = random()*Math.PI*2, y = random(), r = Math.sqrt(1-y*y)
    starPos.push(Math.cos(a)*r,y,Math.sin(a)*r)
    starUv.push(.071+.90*random()**6,random())
  }
  const geom = (position:number[],uv?:number[],index?:number[])=>{
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    if(uv) g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(index) g.setIndex(index)
    return g
  }
  const stars = attach(geom(starPos,starUv),starsVertex,starsFragment,-110,true)
  const curtainPos:number[]=[], curtainIndices:number[]=[]
  const quad = (arr:number[],n:number)=>arr.push(n,n+1,n+2,n+2,n+1,n+3)
  for (let layer=0;layer<2;layer++){
    const segments = 1080
    for(let i=0;i<=segments;i++){
      const t=Math.PI*2*(i/segments-.5)
      if(i<segments) quad(curtainIndices,curtainPos.length/3)
      curtainPos.push(t,0,layer,t,1,layer)
    }
  }
  const aurora = attach(geom(curtainPos,undefined,curtainIndices),auroraVertex,auroraFragment,-120)
  const shaftPos:number[]=[], shaftUv:number[]=[], shaftIdx:number[]=[]
  for(const x of [-52,-14,14,52]){
    for(let i=0;i<3;i++){
      quad(shaftIdx,shaftPos.length/3)
      for(let j=0;j<4;j++) shaftPos.push(x+Math.sign(x)*i*1.42,i,-36)
      shaftUv.push(-1,0,1,0,-1,1,1,1)
    }
  }
  const beams=attach(geom(shaftPos,shaftUv,shaftIdx),beamsVertex,beamsFragment,-65)

  const centers:number[]=[],paths:number[]=[], shellAttr:number[]=[], sparkAttr:number[]=[]
  const ranges:{begin:number,end:number,start:number,finish:number}[]=[]
  for(const [state,x,y,r,depth,palette,flake] of shells){
    const scale=depth/868, radius=scale*r
    const center = [(x-720)*scale,12+(434-y)*scale,91-depth]
    const start=centers.length/3
    const particle=(dx:number,dy:number,dz:number,kind:number,size:number,life:number,
                    steps=1,tail=.3,tint=palette)=>{
      const phase=random()
      for(let j=0;j<steps;j++){
        centers.push(...center)
        paths.push(dx*radius,dy*radius,dz*radius)
        shellAttr.push(state,tint,life,phase)
        sparkAttr.push(j/steps,kind,tail,size*(j===0?1:.61))
      }
    }
    particle(0,0,0,3,5.25,1,39,.32)
    particle(0,0,0,4,248,1.75)
    // Spherical star shells, sparklers and slowly raining silver dust.
    for(let j=0;j<(flake?94:322);j++){
      const angle = random()*Math.PI*2, z = random()*2-1
      const mag = Math.sqrt(1-z*z)*(.83+.21*random())*(flake?.45:(j<68?.58:1))
      const dx = Math.cos(angle)*mag,dy=Math.sin(angle)*mag
      particle(dx,dy,z*.55,0,3.8+random()*1.9,1.63+random()*1.22,21,.4+random()*.56)
      if(j%2===0)
        particle(dx,dy,z*.55,2,2.95+random()*1.28,2.2+random()*(state>.72?3.66:1.05))
    }
    if(flake){
      const line = (x1:number,y1:number,x2:number,y2:number,width:number,steps:number)=>{
        for(let k=0;k<steps;k++){
          const t = k/steps
          const px = x1 + (x2-x1)*t, py=y1+(y2-y1)*t
          particle(px+.008*random(),py+.008*random(),.015*random(),1,
                   width*(.77+random()*.41),2.12+random()*.58)
          if(k%3===0) particle(px+.06*(random()-.5),py+.06*(random()-.5),0,2,2.89,2.5+random()*.88)
        }
      }
      for(let j=0;j<6;j++){
        const a=(j+.5)*Math.PI/3
        const dx = Math.cos(a),dy=Math.sin(a)
        line(0,0,dx,dy,5.4,47)
        particle(dx,dy,0,1,13.3,2.31)
        for(const sign of [-1,1]){
          for(const [pos,len] of [[.26,.233],[.60,.29],[.79,.153]]){
            const b = a + sign*.87
            line(dx*pos,dy*pos,dx*pos+len*Math.cos(b),dy*pos+len*Math.sin(b),4.75,Math.round(len*45))
          }
          const q=a+sign*Math.PI/6
          line(dx*.58,dy*.58,.36*Math.cos(q),.36*Math.sin(q),3.54,13)
        }
      }
    }
    if(state>.72){
      // Long-lived drifting willow embers after the last primary sparks die.
      for(let j=0;j<277;j++){
        const angle=random()*Math.PI*2,breadth=(.58+random()*.67)
        particle(Math.cos(angle)*breadth,Math.sin(angle)*breadth,random()-.5,5,
                 3.12+random()*2.84,4.33+random()*2.25,5,.27)
      }
    }
    ranges.push({begin:state-1.28/32,end:state+(state>.72?6.86:3.45)/32,start,finish:centers.length/3})
  }
  const fxGeometry=geom(centers)
  fxGeometry.setAttribute('path',new T.Float32BufferAttribute(paths,3))
  fxGeometry.setAttribute('shell',new T.Float32BufferAttribute(shellAttr,4))
  fxGeometry.setAttribute('spark',new T.Float32BufferAttribute(sparkAttr,4))
  const bursts=attach(fxGeometry,shellsVertex,shellsFragment,-80,true)
  return (time:number,mood:number,hero:number)=>{
    uniforms.clockS.value=time
    uniforms.mood.value=mood
    uniforms.state.value=hero
    stars.visible=aurora.visible=beams.visible=mood!==2
    let from=Infinity,to=0
    for(const span of ranges){
      if(hero<span.begin || hero>span.end) continue
      from=Math.min(from,span.start)
      to=Math.max(to,span.finish)
    }
    bursts.visible = to>from
    if(bursts.visible) fxGeometry.setDrawRange(from,to-from)
  }
}
