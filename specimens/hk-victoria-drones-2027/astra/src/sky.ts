import * as T from 'three'
import {fog, Forms, Lights, P, random, shared,tau} from './geometry'
const {sin,cos,exp,abs}=Math
export function heavens(scene:T.Scene){
  const sky=new T.Mesh(new T.SphereGeometry(7400,40,24),new T.ShaderMaterial({
    uniforms:shared,depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 ray;void main(){
    ray=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
    }`,
    fragmentShader:fog+`varying vec3 ray;
    float clouds(vec2 p){
     float f=0.,s=.5;
     for(int i=0;i<6;i++){f+=s*noise(p);p=mat2(1.82,1.02,-1.02,1.82)*p+33.3;s*=.53;}
     return f;
    }
    void main(){
     vec3 dir=normalize(ray+1e-6);
     float h=max(0.,dir.y)+smoothstep(0.,600.,cameraPosition.y)*.074;
     float wet=step(1.5,mood),sun=step(.5,mood)-wet;
     vec3 top=mix(vec3(.00094,.0018,.009),vec3(.032,.006,.10),sun);
     vec3 horizon=mix(vec3(.023,.101,.332),vec3(1.19,.306,.067),sun);
     vec3 col=mix(top,horizon,exp(-h*9.8));
     col+=vec3(.006,.009,.032)*exp(-h*3.6);
     col+=sun*vec3(.15,.003,.11)*exp(-abs(h-.19)*8.);
     col+=wet*vec3(.075,.143,.17)*exp(-h*4.);
     vec2 uv=dir.xz/max(.028,h+.041);
     float v=clouds(uv*1.3+vec2(t*.004,7.3));
     float n=smoothstep(.38,.69,v)*smoothstep(0.,.18,h);
     col=mix(col,col*.39+vec3(.005,.010,.023)+sun*vec3(1.13,.268,.092)*exp(-h*8.)+wet*.025,n);
     for(int i=0;i<2;i++){
      vec2 s=dir.xy*(i==0?193.:385.);
      float id=hash(floor(s));
      float a=length(fract(s)-.5);
      col+=vec3(.67,.81,1.)*smoothstep(.981,1.,id)*(1.-smoothstep(.01,.205,a))*(.55+.38*sin(t*1.6+id*500.))*smoothstep(.06,.41,h)*(1.-.75*sun);
     }
     float d=length(dir-normalize(vec3(-.685,.398,-1.)+1e-6));
     col+=(vec3(.28,.52,1.)+sun*vec3(1.,.23,-.61))*(.22*exp(-d*18.)+.42*exp(-d*78.));
     col+=vec3(1.85,1.99,2.1)*(1.-smoothstep(.012,.013,d))*(1.-.56*v);
     col+=.0016*(hash(gl_FragCoord.xy)-.5);
     gl_FragColor=vec4(col,1.);
    }`
  }))
  sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky)
  const rnd=random(341),s=new Forms(),l=new Lights()
  function mountain(x:number,j:number,side:number){
    return (side>0?215+265*exp(-(((x-813)/575)**2))+100*sin(x*.004+4)+87*sin(x*.0023+2):238+94*cos(x*.003+4))+
      101*j+35*sin(x*.011+5*j)+14*cos(x*.027)+10*sin(x*.046+3*j)+5*sin(x*.085)
  }
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const p=(x:number,v:number):P=>[x,Math.max(0,mountain(x,j,side)*v+12*sin(x*.059+v*25)*(1-v)),side>0?-774-635*j-548*v+66*sin(x*.005+v):1750+750*j+561*v]
    for(let i=-280;i<280;i++){
      const x=i*18
      for(let k=0;k<15;k++){
        const v=k/15
        s.quad(p(x,v),p(x+18,v),p(x+18,v+1/15),p(x,v+1/15),[0x102131,0x172846,0x1d345c][j],.53+.21*rnd())
        if(j>1||rnd()>.55-.16*j||v>.85)continue
        const [xx,y,z]=p(x,v)
        for(let u=0;u<4;u++){
          l.point(xx+rnd()*20,y+rnd()*10,z+side*12,rnd()<.8?0xffad58:0xffedd3,6+7*rnd(),.35+1.75*rnd())
        }
      }
    }
  }
  const x=940,y=mountain(x,0,1),z=-1291
  for(let i=0;i<4;i++)s.box(x,y+i*7,z,42,1.3,32,0xffc27a,.92)
  s.box(x,y+12,z,40,37,30,0x4c4550)
  for(let i=-16;i<16;i++){
    const p=(a:number,h:number):P=>[x+a*3,y+32+a*a*.069+h,z+16]
    s.quad(p(i,0),p(i+1,0),p(i+1,14),p(i,14),0x859fac)
    s.rod(p(i,0),p(i+1,0),1.7,0xffd786,3)
    s.rod(p(i,14),p(i+1,14),1.4,0xffffff,2)
  }
  s.build(scene);l.build(scene)
  // Light cones fade radially and along their axes.
  const beams:T.Mesh[]=[]
  for(const [x,z,h] of [[-1150,-252,24],[-770,-263,54],[-625,-222,22],[-280,-165,14],[250,-259,16],[760,-267,31],[1130,-305,58],[-330,793,8],[330,790,8]]){
    for(let j=0;j<2;j++){
      const geo=new T.ConeGeometry(46,635,28,1,true)
      geo.rotateZ(Math.PI);geo.translate(0,317.5,0)
      const mat=new T.ShaderMaterial({uniforms:shared,depthWrite:false,transparent:true,blending:T.AdditiveBlending,side:T.FrontSide,
        vertexShader:`varying float y,edge;void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          edge=abs(dot(normalMatrix*normal,normalize(p.xyz+1e-6)));
          y=position.y/635.;gl_Position=projectionMatrix*p;}`,
        fragmentShader:`varying float y,edge;uniform float mood;
        void main(){gl_FragColor=vec4(vec3(.33,.55,1.)*edge*edge*(.10+.14*step(1.5,mood))*(1.-smoothstep(0.,.94,y)),1.);}`})
      const m=new T.Mesh(geo,mat);m.position.set(x,h,z)
      scene.add(m);beams.push(m)
    }
  }
  return (t:number)=>beams.forEach((b,i)=>{
    const outward=Math.sign(b.position.x)
    b.rotation.z=outward*(.53*sin(t*.21+Math.floor(i/2)*2+.6*(i%2))-.2)
    b.rotation.x=.24*cos(i+t*.18)
  })
}
