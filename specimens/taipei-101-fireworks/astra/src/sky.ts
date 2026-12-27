import * as T from 'three'
import {mesh,scene,camera,V,u,common,rng,texture,TAU} from './core'
export function landscape(){
 const sky=mesh(new T.SphereGeometry(13400,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:common+`varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);float h=max(0.,d.y);
 vec2 p=d.xz/max(.075,h+.078);
 float n=fbm(p*vec2(1.7,2.)+clockS*.006);
 float cirrus=fbm(p*vec2(3.,5.3)+n*2.1+clockS*.009);
 float clouds=smoothstep(.4,.84,n*.56+cirrus*.44);
 vec3 c=mix(vec3(.0034,.005,.019),vec3(.016,.022,.075),exp(-h*6.));
 c+=vec3(.106,.044,.047)*exp(-h*19.);
 c+=clouds*vec3(.044,.033,.081)*(.35+exp(-h*4.));
 if(atmos==1.){
  c=mix(vec3(.031,.014,.078),vec3(.19,.058,.163),exp(-h*5.));
  c=mix(c,vec3(.9,.135,.056),exp(-h*14.));
  c+=vec3(1.65,.53,.085)*exp(-h*34.)*(.55+.45*d.x);
  c=mix(c,vec3(.095,.025,.081),clouds*.87);
  c+=vec3(.92,.19,.095)*smoothstep(.31,.55,cirrus)*(1.-clouds)*exp(-h*7.);
 }else{
  vec2 uv=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*185.;
  float seed=hash(floor(uv));
  vec2 ds=fract(uv)-.5;
  c+=vec3(.7,.82,1.)*step(.954,seed)*exp(-dot(ds,ds)*145.)*smoothstep(.04,.29,h)*(.22+.18*sin(seed*5200.+clockS*1.7));
 }
 gl_FragColor=vec4(c,1.);}`}))
 sky.renderOrder=-100
 const rnd=rng(375)
 for(let layer=0;layer<4;layer++){
  const pos:number[]=[],ix:number[]=[],r=8500-1000*layer
  for(let i=0;i<=1500;i++){
   const a=TAU*i/1500
   const y=710-layer*168+Math.sin(a*13+layer*8)*99+Math.sin(a*28+layer)*58+Math.sin(a*59)*29+Math.sin(a*6-layer)*153+rnd()*24
   pos.push(Math.sin(a)*r,-500,Math.cos(a)*r,Math.sin(a)*r,y,Math.cos(a)*r)
   let j=i*2;if(i)ix.push(j-2,j-1,j,j,j-1,j+1)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix)
  mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...u,k:{value:layer}},
   vertexShader:`varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:common+`uniform float k;varying vec3 w;
   void main(){
    vec3 c=mix(vec3(.074,.058,.102),vec3(.014,.024,.049),k*.315);
    if(atmos==1.)c=mix(vec3(.56,.122,.078),vec3(.069,.032,.085),k*.315);
    c*=.86+.22*fbm(w.xz*.003+w.y*.001);
    float a=hash(floor(vec2(atan(w.x,w.z)*1120.,w.y*.2)));
    c+=vec3(1.,.55,.21)*step(.985,a)*step(.49,noise2(w.xz*.012))*(1.-smoothstep(60.,330.,w.y))*.42;
    gl_FragColor=vec4(c,1.);
   }`}))
 }
 const fogLayers=new T.Group();scene.add(fogLayers)
 for(let j=0;j<3;j++){
  const p=mesh(new T.PlaneGeometry(11500,11500,155,155).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{...u,k:{value:j}},depthWrite:false,transparent:true,side:T.DoubleSide,
   vertexShader:common+`uniform float k;varying vec3 w;
    void main(){w=position;w.y=27.+k*23.+94.*(fbm(w.xz*.003+clockS*.003)-.4);
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
   fragmentShader:common+`uniform float k;varying vec3 w;
    void main(){
    vec2 p=w.xz*.003+vec2(clockS*.009,k*.15);
    float n=fbm(p*1.45+fbm(p*2.3)*1.7);
    float a=smoothstep(.22+k*.061,.64+k*.04,n);
    vec3 col=mix(vec3(.015,.023,.062),vec3(.106,.135,.283),smoothstep(.32,.76,n));
    float light=exp(-length(w.xz)*.002);
    col+=vec3(.54,.17,.087)*(.10+n*.46)*light*(.45+flash);
    col+=vec3(.061,.028,.029)*(1.-k*.3);
    gl_FragColor=vec4(col,a*.68*smoothstep(5.,105.,length(w-cameraPosition)));
    }`}),fogLayers)
  p.renderOrder=j+2
 }
 // Advected banks above the continuous mist. Each slab has a billowing
 // upper boundary, cool occluded underside and a warm, tower-facing edge.
 const clouds:T.Vector4[]=[]
 for(let i=0;i<530;i++){
  const angle=rnd()*TAU,distance=126+Math.pow(rnd(),1.35)*3200
  const size=(160+rnd()*310)*(1+distance*.00023)
  clouds.push(new T.Vector4(Math.sin(angle)*distance,54+rnd()*52,Math.cos(angle)*distance,size))
 }
 const plane=new T.PlaneGeometry()
 const bankGeo=new T.InstancedBufferGeometry()
 bankGeo.index=plane.index;bankGeo.setAttribute('position',plane.attributes.position)
 const centers=new T.InstancedBufferAttribute(new Float32Array(clouds.length*4),4)
 bankGeo.setAttribute('centerSize',centers);bankGeo.instanceCount=clouds.length
 const bank=mesh(bankGeo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:u,
  vertexShader:common+`
   attribute vec4 centerSize;
   varying vec2 q,seed;
   varying vec3 w;
   varying float fade;
   void main(){
    vec3 center=centerSize.xyz;
    float sz=centerSize.w;
    q=position.xy;
    seed=center.xz*.008;
    w=center+vec3(q.x*sz,q.y*sz*.34,0.);
    float d=distance(center,cameraPosition);
    fade=smoothstep(93.,329.,d)*(1.-smoothstep(970.,3750.,d));
    vec4 v=viewMatrix*vec4(center,1.);
    float pitch=abs(cameraPosition.y-center.y)/max(.1,d);
    v.xy+=q*sz*vec2(1.,.33+pitch*.47);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:common+`
   varying vec2 q,seed;
   varying vec3 w;
   varying float fade;
   void main(){
    float r=dot(q,q);
    if(r>.245||fade<.001)discard;
    vec2 coord=q*vec2(6.,3.6)+seed-vec2(clockS*.021,.0);
    float ripple=fbm(coord*1.5);
    float n=fbm(coord+vec2(ripple*1.2,ripple*.7));
    float density=n+.15*ripple-1.53*r;
    float cover=smoothstep(.278,.596,density)*fade;
    float edge=smoothstep(.26,.54,density)*(1.-smoothstep(.54,.88,density));
    float lit=smoothstep(-.25,.51,q.y+.35*(ripple-.4))*(.5+edge*.7);
    float reflected=exp(-.00255*length(w.xz))*(.5+flash*1.15);
    vec3 c=mix(vec3(.016,.019,.049),vec3(.184,.211,.39),lit);
    c+=vec3(.56,.11,.045)*reflected*(lit+edge*.55);
    c+=vec3(.142,.066,.025)*smoothstep(.6,.83,ripple)*(1.-lit);
    gl_FragColor=vec4(c,cover*.63);
   }`
 }),fogLayers)
 bank.frustumCulled=false;bank.renderOrder=6
 const dist=(v:T.Vector4)=>(v.x-camera.position.x)**2+(v.z-camera.position.z)**2
 // Cut individual botanical silhouettes from a seeded recursive canopy.
 const trees=new T.Group();scene.add(trees)
 for(let side of [-1,1]){
 const map=texture(960,960,c=>{
  const twig=(x:number,y:number,a:number,l:number,d:number)=>{
   const X=x+Math.sin(a)*l,Y=y-Math.cos(a)*l
   c.strokeStyle='#050910';c.lineWidth=l*.085;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
   if(d>0)for(let i=0;i<3;i++)twig(X,Y,a+(i-1)*.52+rnd()*.5-.25,l*(.54+rnd()*.25),d-1)
   else {
    for(let i=0;i<29;i++){
     c.fillStyle=rnd()<.77?'#060c13':'#0a151b'
     c.beginPath();c.ellipse(X+rnd()*46-23,Y+rnd()*42-21,2+rnd()*4,4+rnd()*8,rnd()*3,0,TAU);c.fill()
    }
   }
  }
  twig(-40,1020,.23,266,6);twig(300,1050,.63,182,6);twig(610,1060,.4,110,5)
 })
 const tree=mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),trees)
 tree.renderOrder=50;tree.userData.side=side
 }
 return (preset:number,rot:number)=>{
  sky.position.copy(camera.position)
  fogLayers.visible=u.atmos.value===2
  if(fogLayers.visible){
   clouds.sort((a,b)=>dist(b)-dist(a))
   clouds.forEach((p,i)=>centers.setXYZW(i,p.x,p.y,p.z,p.w));centers.needsUpdate=true
  }
  trees.visible=preset===1&&Math.abs(rot)<.6
  if(trees.visible)for(const t of trees.children){
   const s=t.userData.side
   const h=2*Math.tan(camera.fov*Math.PI/360)*22,w=h*camera.aspect
   t.position.copy(new V(s*(w*.5-h*.177)-rot*20,-h*.395,-22).applyQuaternion(camera.quaternion)).add(camera.position)
   t.quaternion.copy(camera.quaternion);t.scale.set(-s*h*.535,h*.535,1)
  }
 }
}
