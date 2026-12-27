import * as T from 'three';
import { palettes, pigmentNames } from './palettes';

export function rgb(hex: string) {
  const channel = (offset: number) => parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return new T.Vector3(channel(1), channel(3), channel(5));
}

// A world-coordinate shadow atlas records the long silhouettes of the headland's landmarks.
export function shadowAtlas() {
  const el = document.createElement('canvas');
  el.width = el.height = 768;
  const ctx = el.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 768, 768);
  ctx.setTransform(8, 0, 0, 8, 192, 480);
  function silhouette(x: number, z: number, width: number, height: number) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-.60);
    for (let pass = 0; pass < 4; pass++) {
      const radius = width * (1.3 - pass * .15);
      ctx.fillStyle = 'rgba(19,19,19,.165)';
      ctx.beginPath();
      ctx.moveTo(-radius, 0);
      ctx.bezierCurveTo(-radius, height * .4, -radius * .7, height, 0, height * 1.17);
      ctx.bezierCurveTo(radius * .58, height, radius, height * .4, radius, 0);
      ctx.ellipse(0, 0, radius, radius * .63, 0, 0, Math.PI, true);
      ctx.fill();
    }
    ctx.restore();
  }
  const tex = new T.CanvasTexture(el);
  tex.flipY = false;
  tex.generateMipmaps = true;
  return { tex, silhouette };
}

const noise = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031,.11369,.13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}`;
const wave = `float wave(vec2 p) {
  return .20*sin(.71*p.y+.23*p.x+uTime*.87+.65*sin(p.x*.31))
    +.116*sin(.65*p.x-.67*p.y+uTime*.65)+.105*sin(.22*p.y+.18*p.x+uTime*.42);
}`;
const skyPigment = `
vec3 eddy(vec3 base,vec2 coord,vec2 center,vec2 radius){
  vec2 q=(coord-center)/radius;
  float r=length(q),a=atan(q.y,q.x);
  float zone=(1.-smoothstep(.70,1.18,r))*smoothstep(.015,.13,r);
  float phase=r*11.47-a+.20*sin(a*3.+r*5.);
  float curl=.5+.5*cos(phase);
  vec3 under=mix(uPig[3],uPig[4],smoothstep(.27,.91,curl));
  under+=.014*sin(phase*13.+noise2(coord*30.)*2.);
  return mix(base,under,zone*(.24+.21*curl));
}
vec3 skyPaint(vec3 d) {
  float a=atan(d.x,-d.z), e=asin(clamp(d.y,-1.,1.));
  float broad=.016*sin(a*5.+e*8.)+.009*sin(a*14.-e*9.);
  float h=e+broad;
  vec3 base=mix(uPig[2],uPig[1],smoothstep(-.05,.175,h));
  base=mix(base,uPig[0],smoothstep(.075,.36,h));
  // Elongated pigment banks follow the same angular flow as the cards on the dome.
  vec2 cloud=vec2(a*3.7,(e+.031*sin(a*7.)+.026*sin(a*2.8+1.))*34.);
  float wisps=noise2(cloud)*.64+noise2(cloud*2.1)*.25+noise2(cloud*4.7)*.11;
  float bank=smoothstep(.43,.67,wisps)*smoothstep(.002,.065,e);
  float lip=smoothstep(.48,.60,wisps)*(1.-smoothstep(.60,.73,wisps));
  base=mix(base,uPig[3],bank*.68);
  base=mix(base,uPig[4],lip*.24);
  base=eddy(base,vec2(a,e),vec2(.095,.204),vec2(.33,.081));
  base=eddy(base,vec2(a,e),vec2(-.91,.182),vec2(.32,.083));
  float r=length(normalize(vec3(-.44,.176,-1.))-d);
  return mix(base,uPig[5],exp(-r*r*37.)*.38);
}`;
const lighting = `
float beamHit(vec3 p) {
  vec3 d=p-uTower; float l=length(d);
  return smoothstep(.968,.998,dot(d/max(l,.01),uBeam))*exp(-l*.022);
}
float shadow(vec3 p) {
  vec2 uv=(p.xz+vec2(24.,60.))/96.;
  float shade=texture2D(uShade,uv).r;
  vec2 d=p.xz-uPlayer.xz;
  float projection=clamp(dot(d,vec2(.47,.85)),0.,1.67);
  float separation=length(d-vec2(.47,.85)*projection);
  float person=(1.-smoothstep(.16,.57,separation))*(1.-smoothstep(.8,1.85,projection))
    *(1.-smoothstep(.12,.87,p.y-uPlayer.y))*smoothstep(-1.5,-.2,p.y-uPlayer.y);
  float contact=(1.-smoothstep(.06,.40,length(d)))*exp(-abs(p.y-uPlayer.y)*5.);
  return max(1.-shade,max(person*.69,contact*.82));
}
vec3 shadeGround(vec3 color, vec3 p) {
  float s=shadow(p);
  return color*(1.-vec3(.47,.40,.28)*s)+vec3(.01,.009,.03)*s;
}
vec3 finishPaint(vec3 col,vec3 p,vec3 n,float relief) {
  vec3 eye=normalize(cameraPosition-p);
  vec3 sun=normalize(vec3(-.58,.48,-.69));
  float gl=pow(max(dot(n,normalize(eye+sun)),0.),16.);
  col+=vec3(1.,.78,.53)*gl*(.016+.071*relief);
  col+=vec3(1.,.73,.36)*beamHit(p)*(.16+.22*relief);
  col+=vec3(1.,.53,.13)*exp(-length(p-uLamp)*1.85)*.32;
  return col;
}`;
export function makePaint() {
  const shadows = shadowAtlas();
  const u = {
    uPig: { value: palettes[1].colors.map(rgb) },
    uTime: { value: 0 },
    uPlayer: { value: new T.Vector3() },
    uLamp: { value: new T.Vector3() },
    uBrush: { value: .64 },
    uPalette: { value: 1 },
    uRaw: { value: 0 },
    uTower: { value: new T.Vector3() },
    uBeam: { value: new T.Vector3() },
    uShade: { value: shadows.tex },
  };
  const fields = `uniform vec3 uPig[${pigmentNames.length}];
    uniform float uTime,uBrush,uRaw,uPalette;
    uniform vec3 uPlayer,uLamp,uTower,uBeam; uniform sampler2D uShade;`;
  const surfaceVaryings = `varying vec3 vP,vN,vAnchor,vLocalN; varying float vInk; uniform float uSea;`;
  const surfaceVertex = `${fields} ${wave} ${surfaceVaryings}
    attribute float aPig;
    void main(){
      vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      vN=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
      if(uSea>.5){
        p.y+=wave(p.xz);
        vN=normalize(vec3(wave(p.xz)-wave(p.xz+vec2(.35,0)),.35,wave(p.xz)-wave(p.xz+vec2(0,.35))));
      }
      vAnchor=position;vLocalN=normal;vInk=aPig;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`;
  const surfaceFrag = `${fields} ${noise} ${lighting} ${surfaceVaryings}
    uniform float uFixed;
    float grain(vec2 p) {
      p+=.19*vec2(sin(p.y*.8),sin(p.x*1.8));
      return .53*noise2(p*vec2(2.1,11.))+.31*noise2(p*vec2(5.,27.))+.16*noise2(p*vec2(8.,64.));
    }
    vec3 reliefNormal(vec3 n,float height){
      vec3 dx=dFdx(vP),dy=dFdy(vP),rx=cross(dy,n),ry=cross(n,dx);
      float det=dot(dx,rx);
      return normalize(n-sign(det)*(dFdx(height)*rx+dFdy(height)*ry)/max(abs(det),.000001));
    }
    void main(){
      vec3 n=normalize(vN),w=pow(abs(normalize(vLocalN)),vec3(4.)); w/=max(dot(w,vec3(1.)),.01);
      float h=dot(w,vec3(grain(vAnchor.zy),grain(vAnchor.xz),grain(vAnchor.xy)));
      vec3 norm=reliefNormal(n,h*.022);
      float pigment=max(uFixed,vInk);
      vec3 c=uPig[int(pigment+.5)];
      float d=dot(norm,normalize(vec3(-.68,.77,-.39)));
      float mottling=(h-.5)*.20+(noise2(vAnchor.xz*.65+vAnchor.y*.36)-.5)*.095;
      bool earth=(abs(pigment-14.)<.1||abs(pigment-19.)<.1)&&n.y>.66;
      if(earth){
        float z=vP.z;
        float path=1.45+1.6*sin(z*.13)+4.35*exp(-((z+13.)*(z+13.))/95.)+.085*max(0.,-z-15.);
        float edge=abs(vP.x-path)+.42*(noise2(vP.xz*1.65)-.5)+.27*sin(z*1.39);
        vec3 grass=mix(uPig[14],uPig[15],noise2(vP.xz*1.05));
        grass=mix(grass,uPig[21],.23*noise2(vP.xz*.47));
        c=mix(mix(uPig[19],uPig[20],.28*noise2(vP.xz*3.)),grass,smoothstep(.97,1.58,edge));
        c=shadeGround(c,vP);
      }
      if(pigment>=11.&&pigment<=13.&&abs(n.y)<.81){
        float lamina=vP.y*14.+1.9*sin(vP.z*1.17+vP.x*.57)+1.1*noise2(vP.xz*1.7);
        float stone=noise2(vec2(vP.x*.86+vP.z*1.42,vP.y*2.8));
        c=mix(c,uPig[12],.40);
        c=mix(c,uPig[13],.36*stone+.12*smoothstep(.70,1.,sin(lamina)));
        c*=.93+.11*noise2(vec2(vP.z*.4+vP.x*.3,lamina*.64));
      }
      c*=.77+.24*d+mottling;
      c+=vec3(.024,.012,.028)*(1.-d);
      if(uSea>.5){
        float crest=.46+.34*sin(vP.z*.61+sin(vP.x*.35)+uTime*.73)+.17*n.x;
        c=mix(uPig[6],uPig[7],clamp(crest,0.,1.));
        c+=mottling*.55;
        c=mix(c,uPig[8],.29*smoothstep(.62,.85,crest));
        float reflection=(vP.x-(vP.z-14.)*.44)/(2.3+abs(vP.z)*.067);
        float glimmer=exp(-reflection*reflection);
        c=mix(c,uPig[10],glimmer*smoothstep(.50,.78,crest)*.68);
      }
      if(abs(pigment-28.)<.1&&distance(vP,uTower)<1.32){
        float fresnel=.74+.26*cos((vP.y-uTower.y)*37.);
        c=mix(uPig[28],uPig[5],fresnel*.88);
      }
      if(uPalette>2.5&&uSea<.5&&pigment<25.){
        float dust=smoothstep(.44,.92,n.y+(h-.5)*.52);
        c=mix(c,uPig[34],dust*(earth?.55:.68));
      }
      c=finishPaint(c,vP,norm,h);
      c=mix(c,uPig[2],smoothstep(49.,174.,distance(vP,cameraPosition))*.45);
      if(uRaw>.5)c=mix(vec3(.095,.16,.18),c,.32);
      gl_FragColor=vec4(c,1.);
    }`;
  const mats: T.ShaderMaterial[] = [];
  const surface = (fixed = -1, sea = false) => {
    const m = new T.ShaderMaterial({
      uniforms: { ...u, uFixed: { value: fixed }, uSea: { value: +sea } },
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFrag,
      side: T.DoubleSide,
    });
    mats.push(m);
    return m;
  };
  const cardVaryings = `varying vec2 vUv; varying vec3 vP,vN,vAcross; varying float vSeed,vInk,vKind;`;
  const brushes = new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    vertexShader: `${fields} ${wave} ${cardVaryings}
      attribute vec3 iP,iT,iB,iData;
      void main(){
        float s=iData.y,kind=iData.z;vUv=uv;vSeed=s;vInk=iData.x;vKind=kind;
        float width=.40+.93*uBrush;
        vec3 a=iT,b=iB,p=iP;float y=position.y,x=position.x;
        vec3 n=normalize(cross(a,b));
        p+=a*x+b*(y*width+.14*(1.-4.*x*x)*sin(s*22.))+n*position.z*min(length(b),.45)*width;
        if(kind>1.5&&kind<2.5){
          float z=p.z,px=p.x;
          float edge=-7.1+3.7*sin((z+18.)*.114)+7.6*exp(-pow(abs(z+13.),2.)/32.)-5.6*exp(-pow(abs(z+33.),2.)/55.)+.55*sin(z*.57);
          float floorY=2.85+.44*sin(z*.119)+.33*sin(px*.2+z*.075)+1.43*exp(-pow(abs(z+36.),2.)/68.)+.052*clamp(px-8.,0.,24.)+.15*sin(px*.66+z*.32)+min(0.,px-edge-.85)*.52;
          float flex=pow(clamp(p.y-floorY,0.,1.3),1.55);
          float bend=sin(uTime*1.38+px*.64+z*.32)*.16+.06*sin(uTime*.89+z*.43);
          vec2 delta=p.xz-uPlayer.xz;float len=length(delta);
          vec2 part=delta/max(.13,len)*(1.-smoothstep(.16,1.48,len))*.97;
          p.xz+=flex*(part+vec2(bend,bend*.21));p.y-=flex*length(part)*.40;
        }
        if(kind>.5&&kind<1.5)p.y+=wave(p.xz);
        if(kind>5.5&&kind<6.5){
          p.y=mod(p.y-uTime*(.34+s*.4),11.);p.x+=.7*sin(uTime*.55+s*40.);
          vec2 delta=p.xz+modelMatrix[3].xz-uPlayer.xz;
          p.xz+=delta/max(.1,length(delta))*(1.-smoothstep(0.,1.8,length(delta)))*.6;
        }
        vP=(modelMatrix*vec4(p,1.)).xyz;vN=normalize(mat3(modelMatrix)*n);
        vAcross=normalize(mat3(modelMatrix)*b);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
        if(s>.50+.50*uBrush)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `${fields} ${noise} ${lighting} ${skyPigment} ${cardVaryings}
      void main(){
        vec3 c=uPig[int(vInk+.5)];
        if(uRaw>.5){gl_FragColor=vec4(mix(vec3(.23,.39,.41),c,.29),1.);return;}
        float x=vUv.x,y=vUv.y,seed=vSeed;
        float phase=y*(57.+19.*seed)+2.8*sin(x*4.7+seed*19.)+.88*sin(x*12.+seed*39.);
        float fine=sin(phase)*.58+.27*sin(phase*1.73+seed*23.); float aa=1./(1.+fwidth(phase)*.24);
        float groove=fine*aa;
        float edge=smoothstep(.23,.45,abs(y-.5));
        float relief=.48+.25*groove+.27*edge;
        float tooth=noise2(vec2(x*8.,y*39.+seed*127.));
        float taper=sin(clamp(x,0.,1.)*3.14159);
        if(abs(y-.5)>(.19+.30*taper)*(.80+.29*tooth))discard;
        if((x<.16||x>.85)&&tooth<.25)discard;
        c*=.98+.13*(seed-.5)+groove*.055+(tooth-.5)*.06;
        c+=vec3(.067,.018,-.058)*(seed-.5);
        vec3 n=normalize(vN);
        if(n.y<0.&&vKind<1.5)n=-n;
        vec3 ridgeNormal=normalize(n+vAcross*(groove*.37+sign(y-.5)*edge*.44));
        if(vKind<2.5||vKind==5.){
          float d=dot(n,normalize(vec3(-.60,.72,-.43)));
          c*=.81+.17*d;
          if(vKind==2.){
            float light=.23+.41*x+.32*seed+.11*sin(vP.x*.52+vP.z*.41);
            c=mix(c*.64+uPig[14]*.20,c*1.19,light);
          }
          if(vInk>=14.&&vInk<21.||vKind==2.)c=shadeGround(c,vP);
          c+=vec3(.027,.019,.007)*edge;
          c=finishPaint(c,vP,ridgeNormal,relief);
          c=mix(c,uPig[2],.38*smoothstep(50.,174.,distance(vP,cameraPosition)));
        }
        if(vKind==3.||vKind==4.||vKind==7.){
          vec3 base=skyPaint(normalize(vP));
          float strength=vKind==3.?.13+seed*.30:vKind==4.?.44:.25+seed*.36;
          c=mix(base,c,strength);
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
  mats.push(brushes);
  const sky = new T.ShaderMaterial({
    uniforms: u,
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      `varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${fields} ${noise} ${skyPigment} varying vec3 vPos;
      void main(){
        vec3 d=normalize(vPos);float a=atan(d.x,-d.z),e=asin(d.y);vec3 c=skyPaint(d);
        c+=(noise2(vec2(a*67.,(e+.02*sin(a*14.))*680.))-.5)*.039;
        vec3 sun=normalize(vec3(-.44,.176,-1.));float r=length(sun-d);
        c=mix(c,uPig[5],(1.-smoothstep(.041,.044,r))*.98);
        if(uPalette<.5){
          vec2 stars=vec2(a,e)*63.,tile=floor(stars);
          float pt=length(fract(stars)-vec2(hash(tile),hash(tile+2.)));
          c+=uPig[5]*exp(-pt*pt*178.)*.72*step(.82,hash(tile+12.))*smoothstep(.02,.10,e);
        }
        if(uPalette<.5){
          vec2 tile=floor(vec2(a,e)*18.);
          vec2 dxy=fract(vec2(a,e)*18.)-vec2(.22+.56*hash(tile+1.),.22+.56*hash(tile+7.));
          float size=length(dxy),angle=atan(dxy.y,dxy.x);
          float ring=(size-.105+.008*sin(angle*4.))*39.;
          float star=exp(-size*size*2900.)+.35*exp(-size*size*120.)+.12*exp(-ring*ring);
          c=mix(c,uPig[5],clamp(star,0.,1.)*step(.70,hash(tile+11.))*smoothstep(.034,.13,e));
        }
        if(uRaw>.5)c=vec3(.065,.105,.13);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  return { u, brushes, surface, sky, mats, shadows };
}
export type Paint = ReturnType<typeof makePaint>;
