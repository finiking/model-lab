import * as T from 'three'
import {
  time,
  mood,
  surge,
  glslNoise,
  geo,
  make,
  V,
  C,
  rand,
} from './art'
import { level, width, river } from './valley'
const uni = { t: time, mood, surge }
export function water(scene: T.Scene) {
  let v: number[] = [],
    idx: number[] = [],
    uv: number[] = [],
    n = 55
  for (let j = 0; j <= 384; j++)
    for (let i = 0; i <= n; i++) {
      let z = 28 - j * 0.1875,
        s = (2 * i) / n - 1,
        x = river(z) + s * (width(z) + 0.83)
      v.push(x, level(z), z)
      uv.push(s, z)
      if (i * j) {
        let a = j * (n + 1) + i
        idx.push(a - n - 2, a - n - 1, a, a, a - 1, a - n - 2)
      }
    }
  let mat = new T.ShaderMaterial({
    uniforms: uni,
    side: T.DoubleSide,
    vertexShader: `varying vec3 p;varying vec2 u; uniform float t;void main(){
 p=position;u=uv;p.y+=.024*sin(p.x*3.+t*1.31)*sin(p.z*4.-3.*t)+.018*sin(p.z*7.-2.*t+p.x*3.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;varying vec2 u;uniform float t,mood;
 ${glslNoise}
 void main(){
 vec2 q=vec2(u.x*5.,p.z*.84-t*1.66);float bank=smoothstep(.49,.89,abs(u.x));
 float f=fbm(q+fbm(q*1.4+t*.25));
 float k=noise(vec2(8.*q.x+3.*f,q.y*1.69));
 float w=fbm(p.xz*vec2(1.8,7.)+vec2(f,t* -2.));
 vec3 view=normalize(cameraPosition-p+1.e-6);
 vec3 norm=normalize(vec3((f-.45)*.61,1.,(w-.54)*.53));
 float fres=pow(max(1.-dot(view,norm),0.),3.);
 vec3 deep=mood<.5?vec3(.004,.065,.071):mood<1.5?vec3(.086,.09,.066):vec3(.006,.032,.059);
 vec3 high=mood<.5?vec3(.028,.32,.249):mood<1.5?vec3(.39,.176,.077):vec3(.032,.152,.22);
 vec3 refl=mood<.5?vec3(.89,.76,.59):mood<1.5?vec3(1.,.42,.09):vec3(.457,.69,.98);
 float cliff=max(max(1.-smoothstep(.54,1.5,abs(p.z+2.24)),1.-smoothstep(.51,1.45,abs(p.z+9.28))),max(1.-smoothstep(.5,1.6,abs(p.z+16.4)),1.-smoothstep(.59,1.84,abs(p.z-10.84))));
 vec3 c=mix(deep,high,f*.8+.3*w);
 float streak=smoothstep(.61,.81,k*.64+f*.23+w*.23);
 float foam=smoothstep(.65,1.12,cliff*.36+.34*w+.3*f+.29*k+bank*.34);
 c=mix(c,refl,clamp(fres*.24+.019*w+streak*.24,0.,1.));
 c=mix(c,mix(vec3(.64,.8,.72),vec3(.2,.39,.55),step(1.5,mood)),foam);
 float shimmer=pow(max(0.,1.-abs(w-.36)),14.)*smoothstep(.37,.69,f);
 c+=refl*shimmer*.46;
 c+=vec3(1.,.34,.04)*exp(-abs(p.x+.1+(f-.5)*2.)*1.45)*smoothstep(.45,.71,w)*1.3;
 c*=1.-.57*exp(-abs(p.z-7.6+.16*(p.x-5.32))*.74);
 gl_FragColor=vec4(c,1.);}`,
  })
  make(scene, geo(v, idx, uv), mat, false)
}
export function weather(scene: T.Scene) {
  const sky = new T.ShaderMaterial({
    uniforms: uni,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 dir;uniform float t,mood;
 ${glslNoise}
 void main(){ vec3 v=normalize(dir+1.e-6);
 float h=smoothstep(.04,.58,v.y);
 vec3 zen=mood<.5?vec3(.18,.37,.54):mood<1.5?vec3(.25,.072,.144):vec3(.005,.012,.065);
 vec3 horizon=mood<.5?vec3(1.36,1.04,.62):mood<1.5?vec3(1.3,.27,.072):vec3(.104,.207,.396);
 vec3 c=mix(horizon,zen,h);
 vec2 p=v.xz/max(.06,v.y+.16)*2.;p.x+=t*.009;
 float a=smoothstep(.37,.69,fbm(p+fbm(p*2.)));
 c=mix(c,horizon*(1.07+.13*a),a*.66);
 float d=distance(v,normalize(vec3(-.145,.855,-1.)));
 c+=(mood<1.5?vec3(1.,.57,.19):vec3(.32,.66,.99))*(.53*exp(-d*9.)+2.25*(1.-smoothstep(.042,.045,d)));
 if(mood>1.5)c+=step(.998,hash(floor(v.xy*377.)))*.55*h;
 gl_FragColor=vec4(c,1.);}`,
  })
  const dome = make(scene, new T.SphereGeometry(222, 48, 24), sky, false)
  dome.renderOrder = -5
  const haze = { value: C(0xffdfa4) }
  const mist = new T.ShaderMaterial({
    uniforms: { ...uni, haze },
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec2 u;varying vec3 p;void main(){u=uv;p=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 u;varying vec3 p;uniform float t,surge;uniform vec3 haze;
 ${glslNoise}
 void main(){
 vec2 q=p.xy*vec2(.119,.28)+p.z*.63+vec2(-t*.052,.018*t);
 float f=fbm(q+vec2(fbm(q+t*.05),fbm(q-3.7-t*.07))*1.33);
 float k=1.-smoothstep(.035,.51,abs(u.y-.49+(f-.5)*.4));
 float a=k*smoothstep(.27,.77,f)*smoothstep(.0,.16,min(u.x,1.-u.x));
 float b=smoothstep(3.,26.,distance(p,cameraPosition));
 gl_FragColor=vec4(haze,a*(.014+b*.211+surge*.075)*mix(1.,.25,smoothstep(-6.,1.,p.z)));}`,
  })
  for (let i = 0; i < 27; i++) {
    let z = 6 - i * 2.65,
      near = i < 5
    let cloud = make(scene, new T.PlaneGeometry(near ? 30 : 85, near ? 4 : 7 + rand() * 8), mist, false)
    cloud.position.set(0, near ? 0.48 + rand() * 1.82 : 2 + rand() * 7 - z * 0.092, z)
    cloud.rotation.y = 0.45 * (rand() - 0.5)
    cloud.rotation.x = -0.4
  }
  const sun = new T.DirectionalLight(),
    fill = new T.HemisphereLight(),
    rim = new T.DirectionalLight()
  sun.position.set(-18, 31, 12)
  rim.position.set(9, 12, -19)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -25, right: 25, bottom: -22, top: 22, near: 1, far: 86 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.043
  sun.shadow.bias = -0.00019
  sun.shadow.radius = 2.5
  const fog = new T.FogExp2(0xffffff)
  scene.fog = fog
  scene.add(sun, fill, rim)
  let lamps = [
    [-6, 4.15, 2.6],
    [-13, 5, -5],
    [-2, 4, 3],
  ].map(([x, y, z]) => {
    let l = new T.PointLight(0xff7b22, 16, 8, 1.7)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  })
  return (n: number) => {
    fog.color.set([0x9ab4bc, 0xed9064, 0x5777aa][n])
    fog.density = [0.0092, 0.0109, 0.0098][n]
    haze.value.set([0xffeace, 0xffb477, 0x88afe8][n])
    sun.color.set([0xffe1aa, 0xffae66, 0x99b6ff][n])
    sun.intensity = [2.06, 1.44, 0.78][n]
    fill.color.set([0xfff4ef, 0xffc2a5, 0x879fef][n])
    fill.intensity = [1.35, 1, 0.64][n]
    fill.groundColor.set([0xaf8872, 0x815560, 0x524071][n])
    rim.color.set([0xffcd77, 0xff481c, 0x7fbcff][n])
    rim.intensity = [1.88, 2.42, 1.43][n]
    lamps.forEach((l) => (l.intensity = [9, 19, 28][n]))
  }
}
export const finishShader = {
  uniforms: {
    tDiffuse: { value: null },
    zMap: { value: null },
    res: { value: new T.Vector2() },
    unproject: { value: new T.Matrix4() },
    eye: { value: V() },
    ...uni,
  },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse,zMap;uniform vec2 res;uniform mat4 unproject; uniform vec3 eye; varying vec2 u;uniform float t,mood;
 ${glslNoise}
 float depthAt(vec2 p){return 42./(350.-texture2D(zMap,p).r*349.88);}
 void main(){
 vec3 c=texture2D(tDiffuse,u).rgb;
 float depth=depthAt(u),occ=0.;
 // Symmetric depth samples reject a flat, sloping surface.
 for(int i=0;i<9;i++){
 float a=float(i)*2.4+.33*hash(gl_FragCoord.xy);
 float radius=(.12+.059*float(i));
 vec2 delta=vec2(cos(a),sin(a))*clamp(radius*756./max(1.,depth),2.,28.)/res;
 vec2 dz=depth-vec2(depthAt(u+delta),depthAt(u-delta));
 vec2 weight=(1.-smoothstep(vec2(radius*.72),vec2(radius*3.),abs(dz)));
 vec2 pair=clamp(dz/radius,-1.,1.)*weight;
 occ+=clamp(pair.x+pair.y-.055,0.,1.);
 }
 c*=1.-occ*.064*(1.-smoothstep(33.,72.,depth));
 // Integrate world-space banks of ground mist along the visible ray.
 vec4 wp=unproject*vec4(u*2.-1.,1.,1.);
 vec3 ray=normalize(wp.xyz/wp.w-eye+1.e-6);
 float march=min(74.,distance(eye,wp.xyz/wp.w)*depth/350.);
 vec3 stepV=ray*march/12.;
 vec3 pt=eye+stepV*hash(gl_FragCoord.xy);
 float scatter=0.;
 for(int i=0;i<12;i++){
 float altitude=pt.y-1.15+min(0.,pt.z)*.17;
 float cloud=1.-smoothstep(.3,3.8,abs(altitude));
 if(cloud>.01){
 vec2 wind=pt.xz*.11+vec2(t*.052,t*.033);
 float density=smoothstep(.3,.84,noise(wind+.9*noise(wind*2.4)));
 scatter+=density*cloud;
 }
 pt+=stepV;
 }
 vec3 dust=mood<.5?vec3(.85,.78,.61):mood<1.5?vec3(.871,.315,.13):vec3(.086,.171,.363);
 c=mix(c,dust,1.-exp(-scatter*march*.00144));
 float shaft=fbm(vec2((u.x*.74-u.y*.26)*37.+t*.19,2.));
 c+= (mood<1.5?vec3(1.,.76,.45):vec3(.1,.19,.38))*.032*smoothstep(.18,.91,u.y)*smoothstep(.27,.82,shaft);
 vec3 sun=normalize(vec3(-.276,.12,-1.));
 float d=distance(ray,sun);
 vec3 radiance=mood<.5?vec3(1.,.55,.19):mood<1.5?vec3(1.,.21,.043):vec3(.18,.31,.76);
 c+=radiance*(.116+1.29*exp(-d*23.))*exp(-d*4.2)*smoothstep(16.,48.,depth);
 c+=radiance*.117*smoothstep(.42,.76,shaft)*smoothstep(12.,50.,depth)*smoothstep(.19,.89,u.y);
 vec2 v=(u-.5)*vec2(1.12,.91);
 c*=1.01-.56*dot(v,v);
 float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(l),c,1.13);
 c+=.003*(hash(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(max(c,vec3(.0)),1.);}`,
}
