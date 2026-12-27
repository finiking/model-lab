import * as T from 'three'
const vertexShader=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
function buffer(depthBuffer=false){
 const b=new T.WebGLRenderTarget(1,1,{depthBuffer,type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 if(depthBuffer)b.samples=4
 return b
}
export function createFilm(renderer:T.WebGLRenderer){
 const hdr=buffer(true)
 const levels=[buffer(),buffer(),buffer(),buffer(),buffer()]
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial())
 quad.frustumCulled=false
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const blur=new T.ShaderMaterial({
  uniforms:{img:{value:hdr.texture},delta:{value:new T.Vector2()},first:{value:false}},
  vertexShader,fragmentShader:`
  varying vec2 v;uniform sampler2D img;uniform vec2 delta;uniform bool first;
  vec3 tap(vec2 s){
    vec3 c=texture2D(img,v+delta*s).rgb;
    return first ? min(c,vec3(12.))*smoothstep(.86,1.44,max(c.r,max(c.g,c.b))) : c;
  }
  void main(){
    vec3 c=tap(vec2(0.))*.20;
    c+=.13*(tap(vec2(1.,1.))+tap(vec2(-1.,1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,-1.)));
    c+=.07*(tap(vec2(2.,0.))+tap(vec2(-2.,0.))+tap(vec2(0.,-2.))+tap(vec2(0.,2.)));
    gl_FragColor=vec4(c,1.);
  }`
 })
 const grade=new T.ShaderMaterial({
  uniforms:{img:{value:hdr.texture},b0:{value:levels[0].texture},b1:{value:levels[1].texture},
   b2:{value:levels[2].texture},b3:{value:levels[3].texture},b4:{value:levels[4].texture},rain:{value:0},tm:{value:0}},
  vertexShader,fragmentShader:/*glsl*/`
  varying vec2 v;
  uniform sampler2D img,b0,b1,b2,b3,b4;
  uniform float rain,tm;
  float rand(vec2 a){vec3 b=fract(a.xyx*vec3(.1031,.103,.0973));b+=dot(b,b.zyx+19.19);return fract((b.x+b.y)*b.z);}
  float drops(vec2 p,float speed){
   p.x-=p.y*.14;
   vec2 u=p*vec2(170.,7.);
   u.y+=speed*tm+rand(vec2(floor(u.x),.5))*99.;
   vec2 key=floor(u);
   vec2 offset=vec2(.15+.70*rand(key+53.4),.24+.51*rand(key-7.3));
   vec2 q=(fract(u)-offset)*vec2(12.,5.);
   return max(0.,1.-length(q))*smoothstep(.19,.96,rand(key));
  }
  void main(){
   vec3 col=texture2D(img,v).rgb;
   vec3 glow=.20*texture2D(b0,v).rgb+.27*texture2D(b1,v).rgb+.25*texture2D(b2,v).rgb+.18*texture2D(b3,v).rgb+.10*texture2D(b4,v).rgb;
   col+=glow*.47;
   if(rain>.5){
     float streaks=drops(v,10.)+.68*drops(v*1.8+33.,12.)+.31*drops(v*2.6,16.);
     col+=streaks*(vec3(.075,.085,.13)+glow*.27);
   }
   vec2 q=v-.5;
   col*=1.-.70*dot(q,q);
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(rand(gl_FragCoord.xy)-.5)*.011;
  }`
 })
 function render(scene:T.Scene,camera:T.Camera,t:number,m:number){
  renderer.setRenderTarget(hdr);renderer.render(scene,camera)
  quad.material=blur
  let src=hdr
  for(const plane of levels){
   blur.uniforms.first.value=src===hdr
   blur.uniforms.img.value=src.texture
   const radius=src===hdr?.66:1.04
   blur.uniforms.delta.value.set(radius/src.width,radius/src.height)
   renderer.setRenderTarget(plane);renderer.render(quad,cam)
   src=plane
  }
  quad.material=grade
  grade.uniforms.rain.value=+(m===2);grade.uniforms.tm.value=t
  renderer.setRenderTarget(null);renderer.render(quad,cam)
 }
 function resize(w:number,h:number){
  hdr.setSize(w,h)
  for(const l of levels){w=Math.ceil(w*.5);h=Math.ceil(h*.5);l.setSize(w,h)}
 }
 return {resize,render}
}
