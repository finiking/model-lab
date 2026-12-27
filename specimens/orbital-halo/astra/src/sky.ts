import * as T from 'three'
import { glNoise, random } from './math'
function starAtlas(){
  const c=document.createElement('canvas');c.width=4096;c.height=2048
  const g=c.getContext('2d')!,r=random(40291)
  g.fillStyle='#000';g.fillRect(0,0,c.width,c.height)
  for(let i=0;i<22500;i++){
    const x=r()*c.width,y=Math.acos(2*r()-1)/Math.PI*c.height,mag=Math.pow(r(),5),rad=.18+mag*.52
    const warm=r()>.73;g.fillStyle='rgba('+(warm?'250,216,179':'196,219,249')+','+(.21+mag*.63)+')'
    g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill()
    if(mag>.995){const halo=g.createRadialGradient(x,y,0,x,y,2.2);halo.addColorStop(0,'rgba(185,218,255,.27)');halo.addColorStop(1,'rgba(185,218,255,0)');g.fillStyle=halo;g.fillRect(x-4,y-4,8,8)}
  }
  const t=new T.CanvasTexture(c);t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.anisotropy=4;return t
}
export function sharedUniforms(){return {uTime:{value:0},uNight:{value:0},uEclipse:{value:0},uOrbit:{value:0},uSweep:{value:0},uTransit:{value:0}}}
export type AtmosUniforms=ReturnType<typeof sharedUniforms>
export function sky(u:AtmosUniforms){
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{...u,stars:{value:starAtlas()}},
    vertexShader:`varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`
    varying vec3 ray;uniform float uTime,uNight,uEclipse,uOrbit,uSweep,uTransit;uniform sampler2D stars;
    ${glNoise}
    float bands(float r){float d=.34+.07*sin(r*37.)+.04*sin(r*89.)+.025*cos(r*153.);
      return smoothstep(1.20,1.27,r)*(1.-smoothstep(2.08,2.20,r))*d*(1.-.86*exp(-pow(abs(r-1.79)*89.,2.)));}
    void main(){
      vec3 d=normalize(ray);float y=d.y,air=(1.-uOrbit),up=max(y,0.);
      float horizon=exp(-up*8.4)*air;float sunset=pow(max(0.,dot(d,normalize(vec3(-.85,.08,-.85)))),4.);
      vec3 top=mix(vec3(.005,.017,.043),vec3(.004,.006,.023),uNight);
      vec3 haze=mix(vec3(.22,.43,.65),vec3(.57,.40,.25),sunset*.8);
      haze=mix(haze,vec3(.19,.19,.28),uEclipse*.85);haze=mix(haze,vec3(.025,.071,.12),uNight);
      vec3 col=mix(top,haze,horizon);col=mix(col,vec3(.0025,.004,.012),uOrbit*.88);
      vec2 ll=vec2(atan(d.z,d.x)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/3.14159265);
      float dust=fbm(d.xz*4.+d.y*2.3),stripe=abs(dot(d,normalize(vec3(.37,.74,.56)))+.29);
      float mist=exp(-stripe*stripe*34.)*pow(dust,2.2);
      col+=mist*vec3(.067,.088,.14)*(1.-.85*horizon);
      vec2 cirrusUV=d.xz/max(d.y+.115,.08);
      float cirrus=fbm(cirrusUV*vec2(1.25,3.7)+vec2(uTime*.0016,4.));
      float filaments=fbm(cirrusUV*vec2(3.1,12.)+cirrus*2.);
      float cloudVeil=smoothstep(.50,.70,cirrus+.13*(filaments-.5))*exp(-max(0.,y)*4.5);
      col=mix(col,vec3(.55,.57,.54),cloudVeil*.17*air*(1.-uNight)*(1.-uEclipse));
      col+=texture2D(stars,ll).rgb*(.90+uNight*.4)*(1.-.94*horizon);
      vec2 a=vec2(atan(d.x,-d.z),y);float wave=.17+.078*sin(a.x*4.3+uTime*.052+.68*sin(a.x*3.1))+.054*sin(a.x*9.7-uTime*.032);
      float h=a.y-wave,fold=fbm(vec2(a.x*10.+uTime*.08,1.5));float raying=.20+.80*pow(vn(vec2(a.x*103.+fold*9.+h*7.-uTime*.12,3.)),1.1);
      float curtain=exp(-max(h,0.)*(10.+8.*fold))*smoothstep(-.018,.012,h)*raying;
      float curtain2=exp(-abs(a.y-wave-.09-.08*sin(a.x*4.+1.7))*15.)*vn(vec2(a.x*97.-uTime*.11,8.));
      col+=uNight*(1.-.8*uOrbit)*(curtain*mix(vec3(.015,.39,.48),vec3(.27,.11,.59),smoothstep(.015,.18,h))+curtain2*vec3(.15,.16,.42))*(.42+.58*fold);
      vec3 planetOffset=vec3(-192.,261.,-756.)-cameraPosition; vec3 planetDir=normalize(planetOffset);
      vec3 right=normalize(cross(planetDir,vec3(0,1,0))),north=cross(right,planetDir);
      float front=dot(d,planetDir);vec2 p=vec2(dot(d,right),dot(d,north))/max(front,.01)*length(planetOffset)/51.9;
      if(front>0. && dot(p,p)<7.4){
        float rr=length(p), t=uTime*.009;
        vec3 ringN=normalize(vec3(.19,-.93,.285)),L=normalize(vec3(-.78,.43,.50));
        float rz=-dot(ringN.xy,p)/ringN.z, radius=length(vec3(p,rz));
        vec3 coronaColor=vec3(1.95,.99,.37);float ang=atan(p.y,p.x);
        float delta=max(rr-1.,0.),spikes=.65+.35*vn(vec2(ang*18.,2.));
        float corona=exp(-delta*19.)*.62+exp(-delta*(4.1+2.*sin(ang*7.)))*.13*spikes;
        vec2 diamond=p-normalize(vec2(-.64,.77));float glint=exp(-length(diamond)*28.)*7.+exp(-abs(diamond.y)*100.-abs(diamond.x)*8.)*.65;
        vec2 starPoint=vec2(-.105,.059)+uTransit*vec2(1.,-.22);
        float sunDist=length(p-starPoint), photosphere=1.-smoothstep(.932,.94,sunDist);
        col+=(corona+glint)*coronaColor*uEclipse+photosphere*uEclipse*vec3(6.7,4.1,1.7);
        float z=sqrt(max(0.,1.-rr*rr));
        if(rr<1.){
          vec3 n=vec3(p,z);float lat=dot(n,normalize(vec3(-.18,.96,.23))),lon=atan(n.x,n.z);
          float turb=fbm(vec2(lon*3.3+sin(lat*12.)*.3+t,lat*15.));
          float belt=.5+.5*sin(lat*19.+turb*2.1+.38*sin(lat*40.));
          vec3 body=mix(vec3(.29,.30,.29),vec3(.73,.59,.40),smoothstep(.12,.83,belt));
          body*=.80+.36*turb+.085*sin(lat*117.+turb*7.);
          float toRing=-dot(n,ringN)/dot(L,ringN);float sh=toRing>0.?bands(length(n+L*toRing)):0.;
          float diffuse=max(dot(n,L),0.);vec3 lit=body*(.115+.99*diffuse)*(1.-sh*.84);
          lit+=pow(1.-z,3.5)*vec3(.20,.24,.24)*(.28+.72*diffuse);lit*=1.-uNight*.45;
          lit=mix(lit,vec3(.009,.014,.026)+.035*body*(.15+diffuse),uEclipse*.99);
          col=mix(col,lit,1.-smoothstep(.994,1.,rr));
        }
        if(rr>=1. || rz>z){
          float dens=bands(radius);vec3 q=vec3(p,rz);float b=dot(q,L);
          float shadow=b<0.?1.-smoothstep(.94,1.02,sqrt(max(0.,dot(q,q)-b*b))):0.;
          vec3 ice=mix(vec3(.38,.39,.40),vec3(.74,.64,.50),.56+.22*sin(radius*35.));
          col=mix(col,ice*(1.-shadow*.77)*(1.-uEclipse*.64),clamp(dens*1.30,0.,.92));
        }
      }
      gl_FragColor=vec4(col,1.);
    }`})
  const m=new T.Mesh(new T.SphereGeometry(2500,48,28),mat);m.renderOrder=-100;m.frustumCulled=false;return m
}
