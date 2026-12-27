import * as THREE from 'three';
import { Edition, editions, randomSource, SKIN_COLUMNS, SKIN_ROWS, smooth } from './study';

function pigmentAtlas() {
  const w = 1024, h = 512, rng = randomSource(82133);
  const channels = Array.from({ length: 3 }, () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    return ctx;
  });
  function stamp(x: number, y: number, z: number, r: number, mode: number, intensity: number) {
    const u = .5 + Math.atan2(x, z) / (2 * Math.PI),
      v = Math.acos(Math.max(-1, Math.min(1, y))) / Math.PI;
    const rx = w * r / (2 * Math.PI * Math.max(.13, Math.sqrt(1 - y * y))), ry = h * r / Math.PI;
    const ctx = channels[mode], tilt = rng() * 6.28, aspect = .78 + .42 * rng(), phase = rng() * 6.28;
    const offsets = [0];
    if (u * w < rx * 2) offsets.push(w);
    if ((1 - u) * w < rx * 2) offsets.push(-w);
    for (const off of offsets) {
      ctx.save();
      ctx.translate(u * w + off, v * h);
      ctx.scale(rx, ry);
      ctx.rotate(tilt);
      ctx.scale(aspect, 1 / aspect);
      if (mode === 0) {
        const halo = ctx.createRadialGradient(0, 0, .48, 0, 0, 1.5);
        halo.addColorStop(0, 'rgba(255,255,255,' + intensity * .46 + ')');
        halo.addColorStop(.65, 'rgba(255,255,255,' + intensity * .18 + ')');
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(-1.5, -1.5, 3, 3);
        const pts = Array.from({ length: 13 }, (_, i) => {
          const a = i / 13 * Math.PI * 2,
            t = 1 + .094 * Math.sin(3 * a + phase) + .077 * Math.cos(2 * a - phase) +
              .044 * Math.sin(5 * a - phase);
          return [Math.cos(a) * t, Math.sin(a) * t];
        });
        ctx.beginPath();
        ctx.moveTo((pts[12][0] + pts[0][0]) / 2, (pts[12][1] + pts[0][1]) / 2);
        for (let i = 0; i < 13; i++) {
          const a = pts[i], b = pts[(i + 1) % 13];
          ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        }
        const grad = ctx.createRadialGradient(-.13, .03, .20, 0, 0, 1.15);
        grad.addColorStop(0, 'rgba(255,255,255,' + intensity + ')');
        grad.addColorStop(.76, 'rgba(255,255,255,' + intensity * .96 + ')');
        grad.addColorStop(1, 'rgba(255,255,255,' + intensity * .35 + ')');
        ctx.fillStyle = grad;
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(-.16, -.22, .02, 0, 0, 1.04);
        if (mode === 1) {
          g.addColorStop(0, 'rgba(255,255,255,' + intensity + ')');
          g.addColorStop(.27, 'rgba(255,255,255,' + intensity * .75 + ')');
          g.addColorStop(.63, 'rgba(255,255,255,' + intensity * .05 + ')');
          g.addColorStop(.80, 'rgba(255,255,255,' + intensity * .39 + ')');
        } else {
          g.addColorStop(0, 'rgba(255,255,255,' + intensity + ')');
          g.addColorStop(.70, 'rgba(255,255,255,' + intensity * .67 + ')');
        }
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
      }
      ctx.restore();
    }
  }
  const n = 257;
  for (let i = 0; i < n; i++) {
    const y = -1 + 2 * (i + .5 + (rng() - .5) * .65) / n,
      t = i * 2.39996323 + (rng() - .5) * .135,
      rad = Math.sqrt(1 - y * y);
    const x = rad * Math.sin(t), z = rad * Math.cos(t);
    if (y < -.22 + .072 * Math.sin(5 * t) || (z > .68 && y < .38)) continue;
    const dorsal = smooth(-.28, .60, y), r = (.034 + .077 * rng() ** 1.35) * (.72 + .29 * dorsal);
    stamp(x, y, z, r, 0, .55 + .43 * rng());
    if (r > .070 && rng() < .52) {
      const aa = t + r * (1.45 + rng()), yy = Math.min(.996, y + (rng() - .5) * r * 2);
      const rr = Math.sqrt(1 - yy * yy);
      stamp(rr * Math.sin(aa), yy, rr * Math.cos(aa), r * .28, 0, .42 + .35 * rng());
    }
  }
  for (let i = 0; i < 3900; i++) {
    const y = rng() * 2 - 1,
      t = rng() * Math.PI * 2,
      rr = Math.sqrt(1 - y * y),
      r = .0028 + .013 * rng() ** 2.4;
    stamp(rr * Math.sin(t), y, rr * Math.cos(t), r, i % 4 === 0 ? 2 : 1, .27 + .67 * rng());
  }
  const data = channels.map((c) => c.getImageData(0, 0, w, h).data), rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = data[0][i];
    rgba[i + 1] = data[1][i];
    rgba[i + 2] = data[2][i];
    rgba[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(rgba, w, h);
  tex.wrapS = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const envCode = `
#include <common>
#include <cube_uv_reflection_fragment>
uniform sampler2D studio;
vec3 studioLight(vec3 r,float rough){return textureCubeUV(studio,normalize(r),max(.06,rough)).rgb;}
`;
const normalWorld = `normalize((vec4(normalize(normalMatrix*normal),0.0)*viewMatrix).xyz)`;
const bodyVert = `
attribute vec3 skinDir;
varying vec3 dir;varying vec3 wn;varying vec3 wp;varying vec3 localView;varying vec2 gridUV;
void main(){
  gridUV=uv;dir=skinDir;wn=${normalWorld};vec4 w=modelMatrix*vec4(position,1.0);wp=w.xyz;
  mat3 basis=mat3(modelMatrix);vec3 toward=cameraPosition-w.xyz;
  localView=vec3(dot(toward,basis[0])/dot(basis[0],basis[0]),dot(toward,basis[1])/dot(basis[1],basis[1]),dot(toward,basis[2])/dot(basis[2],basis[2]));
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const noiseCode = `
float hash3(vec3 x){x=fract(x*.3183099+vec3(.19,.37,.71));x*=17.0;return fract(x.x*x.y*x.z*(x.x+x.y+x.z));}
float grain(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1)),f.x),f.y),f.z);}
vec2 uvSphere(vec3 q){return vec2((dot(q.xz,q.xz)>1e-12?atan(q.x,q.z):0.0)*.159154943+.5,acos(clamp(q.y,-1.0,1.0))*.318309886);}
`;
const output = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
export function makeOptics(env: THREE.WebGLRenderTarget) {
  const defines = {
    ENVMAP_TYPE_CUBE_UV: '',
    CUBEUV_TEXEL_WIDTH: (1 / env.width).toPrecision(12),
    CUBEUV_TEXEL_HEIGHT: (1 / env.height).toPrecision(12),
    CUBEUV_MAX_MIP: (Math.log2(env.height) - 2).toFixed(1),
  };
  const uni = {
    studio: { value: env.texture },
    atlas: { value: pigmentAtlas() },
    puff: { value: 0 },
    clock: { value: 0 },
    meshOn: { value: 0 },
    back: { value: new THREE.Color() },
    side: { value: new THREE.Color() },
    belly: { value: new THREE.Color() },
    dye: { value: new THREE.Color() },
    fin: { value: new THREE.Color() },
    blush: { value: new THREE.Color() },
  };
  const colours = (id: Edition) => {
    const e = editions[id];
    uni.back.value.set(e.back);
    uni.side.value.set(e.side);
    uni.belly.value.set(e.belly);
    uni.dye.value.set(e.spot);
    uni.fin.value.set(e.fin);
    uni.blush.value.set(e.cheek);
  };
  colours('amber');
  const body = new THREE.ShaderMaterial({
    uniforms: uni,
    defines,
    vertexShader: bodyVert,
    fragmentShader: `
    ${envCode}
    ${noiseCode}
    varying vec3 dir;varying vec3 wn;varying vec3 wp;varying vec3 localView;varying vec2 gridUV;
    uniform sampler2D atlas;uniform float puff,clock,meshOn;
    uniform vec3 back,side,belly,dye,blush;
    float triangleWire(vec2 cell){
      vec3 edges=vec3(cell,cell.x+cell.y),width=max(fwidth(edges),vec3(.0001));
      vec3 distancePx=abs(fract(edges+.5)-.5)/width;
      float distanceToEdge=min(distancePx.x,min(distancePx.y,distancePx.z));
      return (1.0-smoothstep(.22,.99,distanceToEdge))*(1.0-.63*smoothstep(.52,1.8,max(width.x,width.y)));
    }
    void main(){
      vec3 d=normalize(dir),n=normalize(wn),v=normalize(cameraPosition-wp);
      vec3 g=texture2D(atlas,uvSphere(d)).rgb;
      float cloudy=grain(d*8.0+3.0)*.65+grain(d*21.0-2.0)*.35;
      vec3 spin=vec3(grain(d*43.0),grain(d*45.0+19.0),grain(d*46.0+6.0))-.5;
      n=normalize(n+spin*mix(.041,.013,puff));float nv=clamp(dot(n,v),0.0,1.0);
      float level=d.y+.08*d.z+.045*sin(d.x*10.0+d.z*7.0)+.055*(cloudy-.5);
      float mantle=smoothstep(-.34,.15,level);
      vec3 base=mix(belly,side,mantle);base=mix(base,back,smoothstep(-.01,.72,level)*.96);
      vec3 deepMark=normalize(d+vec3(-.039,.034,.026)*(1.0+.65*puff));
      float underDye=texture2D(atlas,uvSphere(deepMark)).r;
      float stain=g.r*smoothstep(-.34,-.005,level);
      base=mix(base,dye,underDye*(.18+.13*puff));
      base=mix(base,dye,stain*(.92-.19*puff));base*=.936+.128*cloudy;
      // Warm cheek pigment sits inside the gel and follows the two sockets.
      vec3 cheekSpot=normalize(vec3(.585,-.169,.80));
      vec3 cheekDir=vec3(abs(d.x),d.y,d.z)-cheekSpot;
      vec3 cheekDistance=cheekDir*vec3(.76,1.16,.83);
      float cheek=exp(-dot(cheekDistance,cheekDistance)*38.0);
      base=mix(base,blush,cheek*(.86+.13*puff));
      vec2 beautyDots=vec2(abs(d.x)-.592,d.y+.143);
      float cheekDots=exp(-dot(beautyDots,beautyDots)*4800.0);
      beautyDots-=vec2(.046,-.027);cheekDots+=exp(-dot(beautyDots,beautyDots)*8300.0);
      beautyDots-=vec2(.024,.045);cheekDots+=exp(-dot(beautyDots,beautyDots)*10200.0);
      base=mix(base,dye,.41*cheekDots*cheek);
      vec3 socketDir=normalize(vec3(.537+.025*puff,.263+.018*puff,.81));
      vec3 toEye=vec3(abs(d.x),d.y,d.z)-socketDir;
      float socketShade=exp(-dot(toEye,toEye)*17.5);
      float lipShade=exp(-dot(d-vec3(0.0,-.12,.992),d-vec3(0.0,-.12,.992))*77.0);
      base*=1.0-.39*socketShade-.28*lipShade;
      float pearl=(1.0-mantle)*pow(1.0-nv,1.34);
      base=mix(base,mix(belly,vec3(.77,.91,1.0),.34),pearl*.55);
      vec3 L=normalize(vec3(-.56,.81,.63)),B=normalize(vec3(.72,.55,-.71));
      float lambert=max(dot(n,L),0.0),wrap=clamp((dot(n,L)+.72)/1.72,0.0,1.0);
      float sky=n.y*.5+.5;
      float internal=pow(1.0-nv,1.8)*(.44+.56*max(dot(n,B),0.0));
      vec3 shaded=base*(.245+.37*wrap+.265*lambert+.21*sky);
      shaded+=mix(side,back,.39)*(.039+.12*internal)*(.48+.52*mantle)*(1.0-.70*stain);
      float wall=smoothstep(.08,.85,-d.y);
      shaded*=mix(vec3(1.0),vec3(.80,.67,.58),wall*.82);
      vec3 absorption=-log(clamp(mix(side,back,.68),vec3(.045),vec3(1.0)));
      shaded*=exp(-absorption*(.12+.34*nv)*mantle*(1.0-.68*cheek));
      float internalRim=exp(-pow(abs(nv-.27)*5.1,2.0));
      shaded=mix(shaded,mix(back,belly,.27)*.44,internalRim*(.20+.16*mantle));
      // A second refracted interface models the edge of the expanding air sac.
      float optical=nv+.052*sin(d.y*7.0+d.x*3.0+.26*clock)+.046*cloudy;
      float innerEdge=exp(-70.0*pow(abs(optical-.50),2.0))*(.43+.57*cloudy);
      vec3 opal=mix(side,vec3(1.0,.97,1.0),.47+.14*sin(d.y*6.0+d.z*4.0));
      shaded=mix(shaded,opal*(.78+.21*sky),puff*(.062+.16*internal+.105*innerEdge));
      shaded+=opal*(.085+.25*puff)*internal+vec3(.057,.046,.06)*pearl;
      // Refract a view ray through the coat to an off-centre air bladder. The
      // membrane moves in parallax behind the dye as the specimen is orbited.
      vec3 ray=refract(-normalize(localView),d,.746);
      vec3 axes=vec3(.61,.56,.70)+vec3(.052*puff);
      vec3 origin=(d-vec3(.075,.012,-.13))/axes,travel=ray/axes;
      float aa=max(.001,dot(travel,travel)),bb=dot(origin,travel);
      float disc=bb*bb-aa*(dot(origin,origin)-1.0);
      float hit=(-bb-sqrt(max(.0,disc)))/aa;
      vec3 membrane=normalize(origin+travel*max(.0,hit)+vec3(.00001));
      float incidence=clamp(-dot(normalize(travel),membrane),0.0,1.0);
      float meniscus=smoothstep(-.04,.065,disc)*pow(1.0-incidence,2.4);
      float shimmer=.69+.31*sin(membrane.y*15.0+membrane.z*7.0+.83*clock);
      float clearLayer=puff*puff*(1.0-.67*stain)*(1.0-.67*smoothstep(.55,.92,d.z)*(1.0-smoothstep(.2,.7,d.y)));
      shaded+=opal*meniscus*shimmer*.52*clearLayer;
      shaded+=vec3(.12,.17,.20)*smoothstep(.18,.95,disc)*(1.0-incidence)*clearLayer;
      vec3 reflected=studioLight(reflect(-v,n),mix(.195,.092,puff)+.024*cloudy);
      float gloss=.068+.40*pow(1.0-nv,4.4)+.027*puff;
      shaded+=reflected*gloss;
      float lobe=pow(max(dot(n,normalize(v+L)),0.0),mix(63.0,145.0,puff));
      shaded+=vec3(1.0,.90,.72)*(.15*lobe);
      shaded+=vec3(1.0,.96,.83)*g.g*(.16+.46*sky+.17*puff);shaded*=1.0-g.b*.115;
      // Trace the actual UV triangles in the skin pass, with every third edge accented.
      if(meshOn>.5){
        vec2 cells=gridUV*vec2(${SKIN_COLUMNS.toFixed(1)},${SKIN_ROWS.toFixed(1)});
        float wire=max(.74*triangleWire(cells/3.0),.22*triangleWire(cells));
        shaded=mix(shaded,mix(dye,vec3(.032,.029,.027),.77),wire);
      }
      gl_FragColor=vec4(max(shaded,vec3(.001)),1.0);
      ${output}
    }`,
  });
  const eyes = new THREE.ShaderMaterial({
    uniforms: uni,
    defines,
    vertexShader: `
    varying vec3 en;varying vec3 wn;varying vec3 wp;
    void main(){en=normal;wn=${normalWorld};vec4 w=modelMatrix*vec4(position,1.0);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
    ${envCode}
    varying vec3 en;varying vec3 wn;varying vec3 wp;uniform float puff;
    float box(vec2 q,vec2 wh,float radius){vec2 z=abs(q)-wh+radius;return length(max(z,0.0))+min(max(z.x,z.y),0.0)-radius;}
    void main(){
      vec3 e=normalize(en),n=normalize(wn),v=normalize(cameraPosition-wp);
      vec2 xy=e.xy-vec2(-.025,.008);float rr=length(xy),theta=rr>1e-7?atan(xy.y,xy.x):0.0;
      float pupil=mix(.803,.853,puff);float iris=smoothstep(pupil-.045,pupil+.028,rr)*(1.0-smoothstep(.920,.990,rr))*smoothstep(-.10,.48,e.z);
      float fibers=.5+.5*sin(theta*93.0+2.3*sin(theta*19.0)+rr*37.0);
      float glow=clamp(.39-.57*e.y+.19*e.x,0.0,1.0);
      vec3 color=mix(vec3(.009,.007,.009),vec3(.029,.023,.032),smoothstep(-.24,.90,e.y));
      color+=vec3(.034,.017,.006)*smoothstep(.35,.86,rr)*glow;
      color=mix(color,mix(vec3(.038,.023,.013),vec3(.28,.147,.047),fibers*.10+glow*.65),iris);
      color+=vec3(.27,.155,.060)*exp(-2700.0*(rr-.909)*(rr-.909))*iris*(.17+.83*glow);
      float nv=clamp(dot(n,v),0.0,1.0);
      color+=vec3(.018,.018,.026)*smoothstep(.08,.87,e.y)+vec3(.058,.047,.041)*pow(1.0-nv,2.2);
      color+=studioLight(reflect(-v,n),.265)*(.0035+.058*pow(1.0-nv,4.5));
      vec2 a=xy-vec2(-.29,.38);a=mat2(.95,.31,-.31,.95)*a;
      float key=1.0-smoothstep(-.014,.026,box(a,vec2(.184,.115),.099));
      vec2 b=xy-vec2(.31,.18);b=mat2(.99,-.15,.15,.99)*b;
      float strip=1.0-smoothstep(-.012,.024,box(b,vec2(.054,.067),.052));
      color+=smoothstep(.38,.62,e.z)*(key*vec3(2.6,2.5,2.35)+strip*vec3(1.53,1.58,1.64));
      gl_FragColor=vec4(color,1.0);${output}
    }`,
  });
  const spines = new THREE.ShaderMaterial({
    uniforms: uni,
    defines,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `
    varying vec3 wn;varying vec3 wp;varying vec2 st;attribute vec3 tintInfo;varying float seed;
    void main(){
      st=uv;seed=tintInfo.x;mat4 m=modelMatrix*instanceMatrix;vec4 w=m*vec4(position,1.0);wp=w.xyz;
      mat3 im=mat3(m);vec3 ns=normal/vec3(max(.0000001,dot(im[0],im[0])),max(.0000001,dot(im[1],im[1])),max(.0000001,dot(im[2],im[2])));
      wn=normalize(im*ns);gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `
      ${envCode}
      varying vec3 wn;varying vec3 wp;varying vec2 st;varying float seed;uniform vec3 back,side,belly,dye;uniform float puff;
      void main(){
        vec3 n=normalize(wn),v=normalize(cameraPosition-wp);float nv=clamp(dot(n,v),0.0,1.0),f=pow(1.0-nv,1.65),h=st.y;
        vec3 gel=mix(side,back,.55+.22*seed);gel=mix(gel,dye,.27*(1.0-h));gel=mix(gel,belly,.04+.33*h);
        float nl=max(dot(n,normalize(vec3(-.48,.78,.63))),0.0);
        vec3 col=gel*(.35+.51*nl+.12*h)+mix(side,vec3(1.0),.4)*(.035+.26*f+.09*h*puff);
        col+=studioLight(reflect(-v,n),.125)*(.083+.21*f);
        float alpha=mix(.70,.55,puff)+.21*f+.14*pow(h,2.0);
        gl_FragColor=vec4(col,clamp(alpha,.44,.98));${output}
      }`,
  });
  const fins = new THREE.ShaderMaterial({
    uniforms: uni,
    defines,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      varying vec2 st;varying vec3 wn;varying vec3 wp;
      void main(){st=uv;wn=${normalWorld};vec4 w=modelMatrix*vec4(position,1.0);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
      ${envCode}
      varying vec2 st;varying vec3 wn;varying vec3 wp;uniform vec3 fin,side,belly,dye;uniform float puff;
      void main(){
        float u=st.x,w=st.y,phase=w*13.0+.26*sin(3.2*u+.8+w*4.2)*u+.095*u*sin(w*24.0);
        float ray=abs(sin(3.14159*phase)),rib=exp(-13.0*ray*ray)*smoothstep(.03,.36,u);
        float fine=pow(max(0.0,cos(6.28318*(phase*2.0+.28*sin(u*9.0)))),18.0)*.28;
        vec3 n=normalize(wn);if(!gl_FrontFacing)n=-n;vec3 v=normalize(cameraPosition-wp);
        float nv=clamp(abs(dot(n,v)),0.0,1.0),rim=pow(1.0-nv,2.5);
        float edge=smoothstep(.956,.996,u)+1.0-smoothstep(0.0,.065,min(w,1.0-w));
        vec3 col=mix(fin,belly,.048+.11*sin(w*3.14159));col=mix(col,dye,.12+.33*rib);
        col*=.43+.35*abs(n.y);col*=mix(vec3(1.0),vec3(1.05,.80,.93),.42*u);col+=vec3(.94,.80,.68)*(.039+.065*rib+.060*fine+.10*edge);
        col+=studioLight(reflect(-v,n),.17)*(.056+.13*rim);
        float alpha=clamp(.39+.17*(1.0-u)+.25*rib+.12*fine+.15*edge+.07*rim+.03*puff,0.0,.89);
        gl_FragColor=vec4(col,alpha);${output}
      }`,
  });
  return { uni, colours, body, eyes, spines, fins };
}
export type Optics = ReturnType<typeof makeOptics>;
