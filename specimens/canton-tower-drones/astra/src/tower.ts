import * as THREE from 'three';

const pi = Math.PI, tau = pi*2;
const {sin,cos,sqrt} = Math;
const V = THREE.Vector3;
type V3 = THREE.Vector3;

const vert = /*glsl*/`
  #include <fog_pars_vertex>
  attribute vec2 style;
  varying vec3 vWorld, vN;
  varying vec2 vStyle, vUV;
  void main(){
    vec4 p=vec4(position,1.0);
    vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      n=mat3(instanceMatrix)*n;
    #endif
    vec4 world=modelMatrix*p;
    vWorld=world.xyz;
    vN=normalize(mat3(modelMatrix)*n+vec3(1e-7));
    vUV=uv;
    vStyle=style;
    vec4 mvPosition=viewMatrix*world;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;

const frag = /*glsl*/`
  #include <fog_pars_fragment>
  varying vec3 vWorld, vN;
  varying vec2 vStyle, vUV;
  uniform float clockTime, ceremony, mood;
  const vec3 amber=vec3(1.0,.48,.085);
  const vec3 ivory=vec3(1.,.755,.46);
  const vec3 blue=vec3(.135,.48,1.);
  const vec3 white=vec3(.88,.94,1.0);
  const vec3 red=vec3(1.0,.015,.002);
  const vec3 plum=vec3(.98,.006,.26);
  const vec3 violet=vec3(.305,.016,1.);
  const vec3 aqua=vec3(.012,.56,1.);
  float hash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*vec3(.1111,.1031,.13787));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  vec3 champagne(float y){
    float x=.5+.5*sin(y*.044-clockTime*1.8);
    float s=.5+.5*cos(y*.066-clockTime*2.3);
    return mix(red,vec3(1.12,.32,.026),smoothstep(.36,.98,x*.85+.15*s));
  }
  vec3 leds(float y){
    float spin=clockTime*.54;
    float phase=y*.0176-spin+.29*sin(y*.021+spin);
    vec3 a=mix(aqua,violet,smoothstep(-.7,.62,sin(phase)));
    vec3 b=mix(a,plum,smoothstep(-.37,.8,cos(phase-.63)));
    float flash=smoothstep(.77,1.,cos(phase-1.32));
    b=mix(b,amber*1.35,flash*.89);
    return mix(b,champagne(y),ceremony);
  }
  void main(){
    float y=vWorld.y;
    vec3 n=normalize(vN+vec3(1e-7));
    vec3 eye=normalize(cameraPosition-vWorld+vec3(1e-7));
    vec3 r=reflect(-eye,n);
    float rim=1.-abs(dot(eye,n));
    float side=dot(n,vec3(-.75,.53,-.39))*.5+.5;
    float metal=side*side+.17;
    float farEdge=smoothstep(-10.,12.,dot(vWorld.xz,eye.xz));
    float sun=step(.51,mood)*(1.-step(1.5,mood));
    vec3 light=leds(y+vWorld.x*.3+vWorld.z*.22);
    vec3 base=vec3(.014,.025,.054);
    vec3 c=vec3(0.);
    float tag=vStyle.x;
    if(tag<2.5) {
      // Separate the front filigree from the opposite side of the hollow tube.
      float edge=mix(.16,1.,farEdge);
      float stripe=.78+.22*cos(y*.091-clockTime*2.4+.18*vWorld.x);
      float sheen=.45+metal*.64+rim*.26;
      float power=tag<.5?2.4:(tag<1.5?.67:.56);
      c=base+light*sheen*edge*power*stripe;
      c+=(white*mix(.028,.003,ceremony)+ivory*sun*.18)*metal*edge;
      if(tag<.5)c+=mix(white,amber,.70*ceremony)*.064*metal*edge;
    } else if(tag<4.5) {
      float shaft=1.-step(3.5,tag);
      vec2 grid=vUV*vec2(mix(88.,44.,shaft),.29);
      vec2 cell=fract(grid);
      float windowLight=hash(floor(grid)+.21);
      float mullion=smoothstep(.06,.16,cell.x)*smoothstep(.14,.24,cell.y);
      float glow=smoothstep(.52,.77,windowLight);
      vec3 lamp=mix(blue,ivory,hash(floor(grid)*2.11));
      vec3 shade=base*(.68+.48*rim)+light*(.045+.15*rim);
      shade+=mullion*glow*lamp*(.08+.42*windowLight);
      shade+=light*shaft*(.02+.08*step(.87,cell.x));
      shade+=mix(blue,ivory,sun)*.07*smoothstep(.77,.93,cos(r.x*14.));
      c=shade;
    } else if(tag<5.5) {
      c=mix(amber*1.66,ivory*2.4,metal);
    } else if(tag<6.5) {
      c=mix(mix(blue,white,.39),ivory,ceremony)*(.82+1.9*metal);
    } else if(tag<7.5) {
      c=base*(.59+metal*1.28)+light*.025*(rim+metal*.51)+sun*ivory*.06*metal;
    } else if(tag<8.5) {
      c=red*(2.3+1.9*sin(clockTime*4.23));
    } else if(tag<9.5) {
      float bands=step(.82,fract(y*.073));
      c=mix(mix(light,white,.46),mix(red,ivory,.86),ceremony)*(.19+metal*.47)*mix(.83,.12,bands);
      c+=ivory*rim*.11;
    } else if(tag<10.5){
      float pane=fract(vUV.x*9.);
      float trim=step(.943,pane)+step(.94,fract(.30*(vUV.y+1.32)));
      float sky=smoothstep(-.35,.9,r.y);
      float spec=smoothstep(.955,1.,dot(r,vec3(-.28,.42,-.86)));
      c=base+sky*mix(blue,ivory,sun)*.41+rim*rim*mix(white,amber,ceremony)*1.77;
      c+=ivory*smoothstep(.1,.8,-n.y)*.62+spec*ivory*4.9;
      c=mix(c,ivory*.062,min(1.,trim));
    } else {
      c=mix(ivory,amber,.43)*(.17+metal*.60);
    }
    gl_FragColor=vec4(c*vStyle.y,1.);
    #include <fog_fragment>
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const beaconVert = /*glsl*/`
  uniform float clockTime, pixelRatio;
  varying float intensity;
  void main() {
    vec4 v=modelViewMatrix*vec4(position,1.);
    intensity=.25+.75*smoothstep(-.2,.75,sin(4.23*clockTime));
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(22000./max(1e-5,-v.z),5.,65.)*pixelRatio;
  }
`;
const beaconFrag = /*glsl*/`
  varying float intensity;
  void main() {
    float d=length(gl_PointCoord-.5);
    float glow=exp(-d*12.)*2.+3.*(1.-smoothstep(.048,.080,d));
    gl_FragColor=vec4(vec3(1.,.017,.004)*glow*intensity,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

type Strip = [height: number, radius: number, ratio: number];
class Shells {
  p:number[]=[]; uv:number[]=[]; ix:number[]=[]; style:number[]=[];
  // Indexed surfaces of revolution. Radius, floor elevation, and tilt can vary independently.
  surface(levels:number, point:(s:number,i:number)=>V3, tag:number, strength:number, sides=64) {
    for(let i=0;i<levels;i++) for(let j=0;j<=sides;j++) {
      const s=j/sides, pt=point(s,i), v=this.p.length/3;
      this.p.push(pt.x,pt.y,pt.z);
      this.uv.push(s,pt.y);
      this.style.push(tag,strength);
      if(i<levels-1&&j<sides) {
        const k=v+sides+1;
        this.ix.push(v,k,v+1,k,k+1,v+1);
      }
    }
  }
  geom(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.setAttribute('style',new THREE.Float32BufferAttribute(this.style,2));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    return g;
  }
}

export function createTower(scene: THREE.Scene) {
  const roof=new THREE.Group();
  roof.name='广州塔  ∕  600 m';
  scene.add(roof);
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog, {pixelRatio:{value:1},clockTime:{value:0},ceremony:{value:0},mood:{value:0}}
  ]);
  const steel=new THREE.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms,fog:true,side:THREE.DoubleSide});
  const skin=new Shells();
  const poses:THREE.Matrix4[]=[], details:number[]=[];
  const yAxis=new V(0,1,0);
  const strut=(a:V3,b:V3,r:number,tag:number,weight=1) => {
    const d=b.clone().sub(a), len=d.length();
    if(len<1e-5) return;
    const q=new THREE.Quaternion().setFromUnitVectors(yAxis,d.normalize());
    poses.push(new THREE.Matrix4().compose(a.clone().lerp(b,.5),q,new V(r,len,r)));
    details.push(tag,weight);
  };
  const loop=(f:(angle:number)=>V3,rad:number,tag:number,lum=1,n=48)=>{
    let a=f(0);
    for(let i=1;i<=n;i++){
      const b=f(i*tau/n);
      strut(a,b,rad,tag,lum);
      a=b;
    }
  };
  const beta=.61, e=.742;
  const ellipse=(a:number,y:number,r:number,ratio=e,tilt=0) => {
    const u=cos(a)*r, v=sin(a)*r*ratio;
    return new V(u*cos(beta)+v*sin(beta), y+u*tilt, v*cos(beta)-u*sin(beta));
  };
  const offset=(pt:V3,dy:number)=>pt.clone().addScaledVector(yAxis,dy);
  const baseY=3.5, topY=450, bottom=31.25, top=26.55;
  const slope=Math.tan(pi/12), twist=pi*.75;
  const onRuling=(a:number,t:number) => {
    const foot=ellipse(a,baseY,bottom), head=ellipse(a+twist,topY,top,e,slope);
    // Intersect one straight generator with each of 46 progressively inclined planes.
    const k=t*t*slope;
    const h=(topY-baseY)*t+k*bottom*cos(a);
    const span=head.y-baseY-k*(top*cos(a+twist)-bottom*cos(a));
    return foot.lerp(head,h/Math.max(span,1e-5));
  };
  const radius=(t:number)=>Math.hypot((1-t)*bottom+t*top*cos(twist),t*top*sin(twist));
  const level=(i:number)=>i/45;
  const da=tau/24;
  for(let i=0;i<24;i++) {
    const a=da*i;
    strut(onRuling(a,0),onRuling(a,1),.589,0);
    for(let j=0;j<45;j++){
      strut(onRuling(a,level(j)),onRuling(a-da,level(j+1)),.259,1);
    }
  }
  for(let j=0;j<46;j++){
    const t=level(j);
    loop(a=>onRuling(a,t),j%5===0?.32:.24,2,j===45?2.25:1);
  }
  // Faceted elliptical concrete core with glazed sky-lounges occupying the lower and upper bays.
  const lathe=(rows:Strip[],tag:number,lum=1,tilt=0,n=64) => {
    skin.surface(rows.length,(s,i)=>{
      const [y,r,ratio]=rows[i];
      return ellipse(tau*s,y,r,ratio,tilt);
    },tag,lum,n);
  };
  lathe([[3,8.45,.85],[290,6.73,.86],[450,6.73,.86]],3,.56);
  for(let i=0;i<16;i++){
    const a=tau*i/16;
    strut(ellipse(a,6,8.6,.85),ellipse(a,290,6.88,.86),.2,6,.22);
    strut(ellipse(a,290,6.88,.86),ellipse(a,449,6.88,.86),.2,6,.22);
  }
  for(const [lo,hi,scale] of [[8,94,.78],[99,115,.76],[122,151,.77],
    [328,375,.79],[380,396,.78],[399,439,.84]]){
    const count=Math.ceil((hi-lo)/8);
    const band=(s:number,y:number,radial=0)=>{
      const t=(y-baseY)/(topY-baseY);
      return ellipse(tau*s,y,radius(t)*scale+radial,e,slope*t*t*.72);
    }
    skin.surface(count+1,(s,i)=>band(s,lo+(hi-lo)*i/count),4,.92);
    for(const h of [lo,hi]){
      loop(a=>band(a/tau,h,.25),.59,7);
      loop(a=>band(a/tau,h+.56,.29),.21,6,.66);
    }
    for(let i=0;i<12;i++){
      const s=i/12;
      strut(band(s,lo,.19),band(s,hi,.19),.21,5,.47);
    }
  }
  for(const h of [411,425,433]){
    const t=(h-baseY)/(topY-baseY);
    loop(a=>ellipse(a,h,.88*radius(t),e,t*t*slope*.72),.45,5,1.1);
  }
  // Cantilevered skyboxes with polished brass jambs.
  for(let i=0;i<8;i++){
    const a=tau*(i+.5)/8;
    const y=i%2===0?422:408;
    const base=ellipse(a,y,22.6,e,.17);
    const out=ellipse(a,0,1).normalize(), side=new V(-out.z,0,out.x);
    const pt=(x:number,h:number,d:number)=>base.clone().addScaledVector(side,x).addScaledVector(out,d).addScaledVector(yAxis,h);
    const corners=[[-3.8,-6],[-3.8,5],[3.8,5],[3.8,-6],[-3.8,-6]];
    skin.surface(2,(s,k)=>{
      const [x,z]=corners[Math.round(s*4)];
      return pt(x,k*5,z);
    },4,1.32,4);
    for(const h of [0,5]) skin.surface(2,(s,k)=>pt(7.6*s-3.8,h,11*k-6),7,1.12,1);
    for(let j=0;j<4;j++){
      const [x,d]=corners[j],[xx,dd]=corners[j+1];
      strut(pt(x,0,d),pt(x,5,d),.18,6,.75);
      for(const h of [0,5]) strut(pt(x,h,d),pt(xx,h,dd),.24,5,.92);
    }
  }
  // The amber Spider Walk coils outside the inner core between the two sky gardens.
  const steps=580;
  const stair=(j:number,dr:number,dy:number)=>{
    const t=j/steps, a=t*tau*4.25+.59, y=151+t*177;
    const r=radius((y-baseY)/(topY-baseY));
    return ellipse(a,y+dy,.90*r+dr);
  };
  skin.surface(2,(s,k)=>stair(s*steps,-k*2.1,.04),7,1,steps);
  for(let j=0;j<steps;j++){
    strut(stair(j,0,.12),stair(j+1,0,.12),.38,5,1.43);
    strut(stair(j,0,1.52),stair(j+1,0,1.52),.16,5,1.27);
    if(j%4===0) strut(stair(j,0,.13),stair(j,0,1.52),.12,11);
    strut(stair(j,0,.13),stair(j,-2.1,.13),.16,11,.55);
  }
  // Layered riverfront plaza, an oval glass concourse, and ascending granite steps.
  for(let k=0;k<5;k++){
    const y=2.6+k*.36, r=93-k*3;
    lathe([[y-.34,r,.76],[y,r,.76],[y,r-3.5,.76]],7,1.12);
    loop(a=>ellipse(a,y,r,.76),.2,k%2===0?5:6,.55,80);
  }
  lathe([[3.9,79,.76],[4.95,75,.76],[4.95,1,.76]],7);
  lathe([[4.95,63,.76],[13.5,69,.76]],4,1.61);
  lathe([[13.5,69,.76],[14.5,72,.76],[14.5,59,.76],[17,47,.76],[17,1,.76]],7,1.31);
  for(const [h,r] of [[4.95,64],[13.5,69],[14.5,72],[16.8,48]]){
    loop(a=>ellipse(a,h,r,.76),.36,5,.95,80);
  }
  for(let i=0;i<72;i++){
    const a=tau*i/72;
    strut(ellipse(a,4.95,63,.76),ellipse(a+.021,13.5,69.4,.76),.34,11,1.24);
    if(i%2===0){
      strut(ellipse(a,4,81,.76),ellipse(a,8,81,.76),.12,7);
      strut(ellipse(a,8,81,.76),ellipse(a,8.8,81,.76),.42,5,1.8);
    }
  }
  // Tilted roof and twin guide rails. The pods always hang level.
  lathe([[444,top-.9,e],[448.2,top,e],[450,top,e],[450,.1,e]],7,1.21,slope);
  lathe([[443,top-.65,e],[447,top-.1,e]],4,1.38,slope);
  for(let i=0;i<6;i++){
    loop(a=>ellipse(a,450.1,top-4*i,e,slope),.17,6,.36);
  }
  loop(a=>ellipse(a,448.9,top+.23,e,slope),.5,5,1.58);
  for(let i=0;i<48;i++){
    const a=i*tau/48;
    strut(ellipse(a,450.1,9,e,slope),ellipse(a,450.1,top,e,slope),.14,11,.74);
    strut(ellipse(a,445.1,top-.25,e,slope),ellipse(a,451,top+3.94,e,slope),.34,11);
    strut(ellipse(a,451,top-1,e,slope),ellipse(a,451,top+3.94,e,slope),.22,11);
  }
  loop(a=>ellipse(a,451,top+.16,e,slope),.33,6,.98,96);
  loop(a=>ellipse(a,451,top+3.56,e,slope),.33,5,1.33,96);

  const bubble=new Shells();
  bubble.surface(17,(s,i)=>{
    const polar=(i/16-.5)*pi;
    return ellipse(s*tau,3.45*sin(polar),3.37*cos(polar),1);
  },10,1.21,24);
  for(const h of [-2.55,-1.46,2.35]){
    const r=3.37*sqrt(Math.max(.001,1-(h/3.45)**2))+.09;
    bubble.surface(2,(s,i)=>ellipse(s*tau,h+i*.19,r,1),h===2.35?11:5,1.15,24);
  }
  bubble.surface(3,(s,i)=>ellipse(s*tau,-4.1+i*.89,i===0?1.14:2.09,1),7,1.4,18);
  const crystal=bubble.geom();
  const cabins=new THREE.InstancedMesh(crystal,steel,15);
  cabins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cabins.frustumCulled=false;
  const heroPod=new THREE.Group();
  heroPod.name='455m • Bubble Tram 01';
  heroPod.add(new THREE.Mesh(crystal,steel));
  roof.add(cabins,heroPod);
  const north=Math.atan2(-cos(beta)/e,sin(beta));
  const pod=(time:number,index=0)=>{
    const angle=north+.030*(time-12)+tau*index/16;
    return ellipse(angle,455.1,top+1.86,e,slope);
  }
  // Nested steel drums, sectional broadcast antenna and aviation beacons.
  const beacons:V3[]=[];
  for(const [y0,y1,r0,r1,n] of [[444,478,7.4,6.3,18],[478,500,6.,5.1,15],
    [500,519,5.,4.28,12],[519,548,4.,3.25,9],[548,567,3.4,2.28,7],
    [567,583,2.27,1.48,6],[583,600,1.13,.49,5]]){
    lathe([[y0,r0,1],[y1,r1,1],[y1,.08,1]],9,.94,0,32);
    for(let j=0;j<n;j++){
      const a=tau*j/n;
      strut(ellipse(a,y0,r0+.25,1),ellipse(a,y1,r1+.25,1),.24,6,.91);
    }
    const count=Math.max(1,Math.round((y1-y0)/7));
    for(let k=1;k<=count;k++){
      const u=k/count, r=r0+(r1-r0)*u, h=y0+(y1-y0)*u;
      loop(a=>ellipse(a,h-.42,r+.38,1),.45,7,1.22,24);
      loop(a=>ellipse(a,h,r+.41,1),.21,5,.93,24);
    }
    if(y1===500||y1===548||y1===583||y1===600){
      for(let k=0;k<(y1===600?1:3);k++){
        const p=ellipse(k*tau/3,y1,y1===600?0:r1+1.01,1);
        strut(offset(p,-.85),offset(p,.47),.63,8,1.7);
        beacons.push(p);
      }
    }
  }
  const lights=new THREE.Points(new THREE.BufferGeometry().setFromPoints(beacons),new THREE.ShaderMaterial({
    uniforms, vertexShader:beaconVert, fragmentShader:beaconFrag,
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
  }));
  const tube=new THREE.CylinderGeometry(1,1,1,7,1,true);
  tube.setAttribute('style', new THREE.InstancedBufferAttribute(new Float32Array(details),2));
  const truss=new THREE.InstancedMesh(tube,steel,poses.length);
  poses.forEach((mat,i)=>truss.setMatrixAt(i,mat));
  roof.add(truss,new THREE.Mesh(skin.geom(),steel),lights);

  const m=new THREE.Matrix4();
  function update(time:number,heroState:number,mood:number){
    uniforms.clockTime.value=time;
    uniforms.pixelRatio.value=THREE.MathUtils.clamp(Math.min(innerWidth/1180,innerHeight/810)*Math.min(devicePixelRatio,1.5),.43,2.5);
    uniforms.ceremony.value=THREE.MathUtils.smoothstep(heroState,.421,.515)
      *(1-THREE.MathUtils.smoothstep(heroState,.745,.816));
    uniforms.mood.value=mood;
    heroPod.position.copy(pod(time));
    for(let j=0;j<15;j++){
      cabins.setMatrixAt(j,m.identity().setPosition(pod(time,j+1)));
    }
    cabins.instanceMatrix.needsUpdate=true;
  }
  update(0,0,0);
  return { update,pod,heroPod,roof };
}
