import * as T from 'three';

export const hash = (x: number, y: number) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export const noiseGL = `
float hash2(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);}
float fbm(vec2 p){return .54*noise2(p)+.27*noise2(p*2.06+7.24)+.13*noise2(p*4.13+15.3)+.06*noise2(p*8.32+31.7);}
`;
export const sunDir = new T.Vector3(-0.885, 0.113, -0.461).normalize();
export function createEnvironment(scene: T.Scene) {
  const env = {
    night: { value: 0 },
    tm: { value: 0 },
    sun: { value: sunDir },
    travel: { value: new T.Vector2() },
    heading: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(550, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: env,
      vertexShader:
        'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 ray;uniform float night,tm;uniform vec3 sun;${noiseGL}
 void main(){
 vec3 d=normalize(ray);float h=max(d.y,0.),sd=max(dot(d,sun),0.);
 vec3 horizon=mix(vec3(.67,.72,.79),vec3(.99,.754,.55),pow(sd,7.));
 vec3 day=mix(horizon,vec3(.27,.45,.62),pow(smoothstep(0.,.53,h),.58));
 day+=vec3(.32,.19,.075)*pow(sd,43.)+vec3(.18,.16,.11)*pow(sd,580.);
 vec2 cp=d.xz/(max(h,.006)+.052)*vec2(2.3,4.7);
 float cl=fbm(cp*.80+vec2(tm*.002,0.))*.68+fbm(cp*vec2(.63,2.5)+18.)*.32;
 float clouds=smoothstep(.45,.69,cl)*smoothstep(.004,.065,h);
 day=mix(day,mix(vec3(.62,.63,.72),vec3(.99,.83,.70),pow(sd,3.)),clouds*.59);
 float wisp=smoothstep(.43,.66,fbm(cp*vec2(.4,3.9)+9.))*smoothstep(.05,.28,h);day=mix(day,vec3(.90,.84,.82),wisp*.21);
 day+=vec3(1.,.93,.72)*smoothstep(.99983,.999955,sd)*.9;
 vec3 dark=mix(vec3(.082,.14,.22),vec3(.009,.019,.067),smoothstep(0.,.42,h));
 vec2 starUV=vec2(atan(d.z,d.x),asin(d.y))*440.;float star=hash2(floor(starUV));dark+=step(.996,star)*(1.-smoothstep(.10,.48,length(fract(starUV)-.5)))*.72*smoothstep(.01,.20,h);
 // Folded, stratified curtains with fine vertical auroral rays.
 float az=atan(d.x,d.z);vec3 aur=vec3(0.);
 for(int i=0;i<4;i++){
  float k=float(i),a=az+.067*k;
  float folded=a+.055*sin(a*5.6+tm*.084);
  float edge=.102+.047*sin(folded*4.8+tm*.07+k*.65)+.029*sin(folded*11.5-tm*.051+k*.75)+k*.031;
  float above=h-edge,fil=.26+.74*noise2(vec2(folded*164.+k*2.8,tm*.105));
  float trail=smoothstep(-.016,.005,above)*exp(-max(0.,above)*(18.+3.*k));
  float rim=exp(-abs(above)*147.);
  float folds=.56+.44*noise2(vec2(a*21.+k,tm*.11));
  float violet=clamp(.14*k+smoothstep(.035,.13,above)*.61+.22*sin(a*2.3+k),0.,1.);
  aur+=mix(vec3(.068,.92,.54),vec3(.62,.19,.86),violet)*folds*fil*(trail+rim*.46)*.9;
 }
 dark+=(1.-exp(-aur*1.30))*smoothstep(.012,.10,h);
 gl_FragColor=vec4(mix(day,dark,night),1.);}`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
  const water = new T.Mesh(
    new T.PlaneGeometry(1050, 1050),
    new T.ShaderMaterial({
      uniforms: env,
      vertexShader:
        'varying vec3 wpos;void main(){vec4 p=modelMatrix*vec4(position,1.);wpos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 wpos;uniform vec2 travel;uniform float tm,night,heading;uniform vec3 sun;${noiseGL}
 void main(){
 vec2 q=wpos.xz+travel;
 float n=fbm(q*vec2(.63,1.45)+tm*vec2(.065,.08));float ripple=sin(q.y*5.+q.x*.6+8.*n+tm*1.23);
 vec3 normal=normalize(vec3(.14*(n-.5)+.05*sin(q.x*4.+n*9.+tm),1.,.078*ripple+.07*(noise2(q)-.5)));
 vec3 V=normalize(cameraPosition-wpos);float fres=pow(1.-max(dot(V,normal),0.),2.);
 vec3 col=mix(vec3(.093,.222,.29),vec3(.42,.60,.68),fres*.86+n*.14);
 float spec=pow(max(dot(normal,normalize(sun+V)),0.),155.);col+=spec*vec3(.98,.69,.41)*.88;
 col+=vec3(.065,.081,.095)*(smoothstep(.70,.98,ripple)*n);
 vec3 nc=mix(vec3(.024,.072,.115),vec3(.12,.26,.31),fres+n*.10);
 vec2 hull=vec2(wpos.x*cos(heading)-wpos.z*sin(heading),wpos.z*cos(heading)+wpos.x*sin(heading));
 float wake=(1.-smoothstep(8.,17.5,hull.y))*(1.-smoothstep(20.,62.,-hull.y));
 float rail=abs(abs(hull.x)-(4.1+.07*max(0.,-hull.y-7.)));
 float churn=exp(-rail*rail/1.7)*wake+.51*exp(-hull.x*hull.x/7.)*smoothstep(12.,22.,-hull.y)*wake;
 float foam=churn*smoothstep(.42,.71,fbm(q*1.9+tm*.17)+.07*ripple);
 col=mix(col,vec3(.83,.90,.90),foam*.84);nc+=vec3(.19,.28,.34)*foam;
 float far=smoothstep(43.,60.,length(wpos.xz));
 if(far>.0){
 vec2 grid=q/6.4,id=floor(grid),fr=fract(grid);float near1=5.,near2=6.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j);vec2 r=o+.12+.76*vec2(hash2(id+o),hash2(id+o+45.))-fr;float len=dot(r,r);if(len<near1){near2=near1;near1=len;}else{near2=min(near2,len);}}
 float seam=smoothstep(.002,.035,near2-near1);seam=mix(seam,.996,smoothstep(42.,104.,length(wpos.xz)));
 float ice=far*seam*smoothstep(.18,.41,fbm(q*.029));
 vec3 floe=mix(vec3(.68,.78,.84),vec3(.86,.89,.90),fbm(q*.54))+.025*n;
 col=mix(col,floe,ice);nc=mix(nc,floe*vec3(.25,.38,.51),ice);}
 gl_FragColor=vec4(mix(col,nc,night),1.);
 }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.1;
  scene.add(water);
  const mountains = new T.Group();
  scene.add(mountains);
  for (let layer = 0; layer < 2; layer++) {
    const ring = 580,
      rows = 32,
      vertices: number[] = [],
      indices: number[] = [];
    const smooth = (angle: number, freq: number, salt: number) => {
      const q = ((angle / (Math.PI * 2) + 3) % 1) * freq,
        n = Math.floor(q),
        f = q - n,
        t = f * f * (3 - 2 * f);
      return T.MathUtils.lerp(hash(n, salt), hash((n + 1) % freq, salt), t);
    };
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < ring; i++) {
        const a = (i / ring) * Math.PI * 2,
          f = j / rows,
          crest = 0.55 + 0.18 * (smooth(a, 9, 20 + layer) - 0.5);
        const rv = 0.75 * smooth(a, 17, 19 + layer * 51) + 0.25 * smooth(a, 35, 33 + layer);
        const sharpen = 1 - Math.abs(2 * rv - 1);
        const valley =
          1 - 0.88 * Math.pow(Math.max(0, -0.925 * Math.cos(a) - 0.368 * Math.sin(a)), 37);
        const profile = Math.pow(
          Math.max(0, 1 - Math.abs(f - crest) / (f < crest ? crest : 1 - crest)),
          1.32,
        );
        const peak = (layer ? 8 : 3) + (layer ? 41 : 29) * Math.pow(rv, 1.7);
        const drain = 1 - Math.abs(2 * smooth(a + 0.028 * (1 - f), 77, 25 + layer) - 1);
        const slope = profile * (peak * valley + (drain - 0.45) * 5.2 + sharpen * 1.9);
        const r = (layer ? 217 : 119) + f * (layer ? 112 : 88) + 13 * smooth(a, 19, 58 + layer);
        const h =
          slope +
          (smooth(a + 0.069 * (1 - f), 113, 3) - 0.5) * 4.2 * profile +
          (smooth(a - 0.042 * f, 63, 65) - 0.5) * 3.7 * profile -
          1.2;
        vertices.push(Math.cos(a) * r, h, Math.sin(a) * r);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < ring; i++) {
        const k = (i + 1) % ring,
          a = j * ring + i,
          b = j * ring + k,
          c = (j + 1) * ring + k,
          d = (j + 1) * ring + i;
        indices.push(a, b, c, a, c, d);
      }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...env, farLayer: { value: layer } },
      vertexShader: `
   varying vec3 nrm,world;void main(){nrm=normal;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 world,nrm;uniform vec3 sun;uniform float night,farLayer;${noiseGL}
   void main(){
    vec3 N=normalize(nrm);if(N.y<0.)N=-N;
    float grit=fbm(world.xz*.36+world.y*.21),fine=noise2(world.xz*2.1);
    float light=dot(N,normalize(vec3(-.86,.34,-.37)));
    float slope=1.-N.y;float rock=smoothstep(.13,.43,slope+(grit-.52)*.47-.06*light);
    rock+=.24*exp(-world.y*.27)*smoothstep(.48,.7,grit);
    vec3 snow=mix(vec3(.59,.70,.83),vec3(.99,.89,.76),smoothstep(-.18,.62,light));
    vec3 stone=mix(vec3(.32,.41,.54),vec3(.65,.64,.65),smoothstep(-.25,.62,light));
    vec3 c=mix(snow,stone,clamp(rock,0.,1.))+(grit-.53)*.068+(fine-.5)*.019;
    float haze=.18+farLayer*.29+.10*exp(-.1*max(world.y,0.));
    c=mix(c,mix(vec3(.77,.76,.79),vec3(.86,.79,.73),max(light,0.)),haze);
    gl_FragColor=vec4(mix(c,c*vec3(.18,.29,.44),night),1.);
   }`,
    });
    mountains.add(new T.Mesh(geom, mat));
  }
  return {
    update(t: number, night: number, x: number, z: number, cam: T.Camera, heading: number) {
      env.heading.value = heading;
      env.tm.value = t;
      env.night.value = night;
      env.travel.value.set(x, z);
      sky.position.copy(cam.position);
      mountains.rotation.y = 0;
      mountains.position.set(-x * 0.025, 0, -z * 0.025);
      if (Math.abs(x) + Math.abs(z) > 800)
        mountains.position.set(-Math.sin(x / 400) * 10, 0, -Math.sin(z / 400) * 10);
    },
  };
}
