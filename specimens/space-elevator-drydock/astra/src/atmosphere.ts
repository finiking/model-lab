import * as T from 'three';
import { TAU, random, group } from './core';
export type Weather = 'terminator' | 'aurora' | 'dyson';
const vertexPass = `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const glnoise = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise2(p)*.5+noise2(p*2.03+17.2)*.26+noise2(p*4.07+9.3)*.14+noise2(p*8.19+44.1)*.07+noise2(p*16.3)*.03;}`;

export function environment(renderer: T.WebGLRenderer) {
    const stage = new T.Scene(), sky = new T.Mesh(new T.SphereGeometry(60, 32, 20), new T.ShaderMaterial({ side: T.BackSide,
        vertexShader: 'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 dir;void main(){vec3 d=normalize(dir);float sky=smoothstep(-.35,.7,d.y);
    vec3 c=mix(vec3(.018,.035,.058),vec3(.33,.49,.69),sky);
    c+=vec3(1.46,1.54,1.64)*smoothstep(.62,.72,d.y+sin(d.x*2.)*.15)*(1.-smoothstep(.86,.98,d.y));
    float band=exp(-abs(d.y-.12)*9.); c+=mix(vec3(.26,.50,.72),vec3(1.8,1.08,.49),smoothstep(-.4,.8,d.x))*band;
    c+=vec3(5.,3.2,1.8)*smoothstep(.86,.99,dot(d,normalize(vec3(.8,.34,.48))));
    gl_FragColor=vec4(c,1.);}` }));
    stage.add(sky);
    const gen = new T.PMREMGenerator(renderer), env = gen.fromScene(stage, .025, .1, 150);
    sky.geometry.dispose();
    sky.material.dispose();
    gen.dispose();
    return env;
}

function starAtlas() {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1152;
    const ctx = c.getContext('2d')!, rng = random(23884);
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 3700; i++) {
        const x = rng() * c.width, y = rng() * c.height, w = rng(), r = (w > .985 ? 1.10 : .24) + rng() * .55, a = .18 + rng() * .72;
        ctx.fillStyle = 'rgba(' + (rng() > .78 ? '255,223,178' : '191,212,240') + ',' + a + ')';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        if (w > .994) {
            const g = ctx.createRadialGradient(x, y, 0, x, y, 6);
            g.addColorStop(0, 'rgba(215,233,255,.49)');
            g.addColorStop(1, 'transparent');
            ctx.fillStyle = g;
            ctx.fillRect(x - 6, y - 6, 12, 12);
        }
    }
    const tex = new T.CanvasTexture(c);
    return tex;
}

export function backdrop(scene: T.Scene) {
    const mat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { stars: { value: starAtlas() }, uMode: { value: 0 }, uAspect: { value: 1.78 }, uSun: { value: new T.Vector2(.79, .76) }, uReceiver: { value: new T.Vector2(.64, .78) } }, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.99999,1.);}`,
        fragmentShader: `varying vec2 vUv;uniform sampler2D stars;uniform float uMode,uAspect;uniform vec2 uSun,uReceiver;${glnoise}
    void main(){
      vec2 uv=vUv, q=vec2(uv.x*uAspect,uv.y);
      float f=fbm(q*3.5+vec2(3.,11.)),g=fbm(q*8.+f*2.);
      float belt=exp(-abs(uv.y-(.56+.16*sin(uv.x*3.1-1.3)+.14*(f-.5)))*7.);
      vec3 col=mix(vec3(.0045,.008,.015),vec3(.011,.023,.049),smoothstep(.0,.9,uv.x));
      col+=vec3(.013,.028,.062)*belt*(.11+g*1.3);
      float glow=exp(-length((uv-uSun)*vec2(2.5,2.8))*2.9);
      col+=mix(vec3(.124,.067,.033),vec3(.042,.044,.118),step(.5,uMode)*(1.-step(1.5,uMode)))*glow*(.47+f);
      float dust=exp(-abs(uv.y-(.32+.45*uv.x+.27*(f-.5)))*8.);
      col+=vec3(.010,.019,.038)*dust*smoothstep(.33,.66,g);
      if(uMode>1.5){float pool=exp(-length((uv-uReceiver)*vec2(uAspect,1.))*5.8);
        col+=vec3(.205,.074,.014)*pool*(.71+.72*f)+vec3(.057,.021,.008)*belt*glow;}
      if(uMode>.5&&uMode<1.5){
        float veil=exp(-abs(uv.y-(.42+.15*sin(uv.x*4.7-.8)+.24*(f-.5)))*12.);
        col+=mix(vec3(.006,.038,.032),vec3(.031,.009,.062),g)*veil*(.26+.74*uv.x);
      }
      float limb=.235+.19*(uv.x-.35)-.15*(uv.x-.52)*(uv.x-.52);
      float h=uv.y-limb;
      float air=exp(-abs(h)*23.)*(.32+.7*uv.x);
      col+=mix(vec3(.020,.067,.112),vec3(.091,.064,.046),step(1.5,uMode)*.72)*air;
      float land=1.-smoothstep(-.01,.01,h);
      float weather=fbm(vec2(q.x*11.+h*3.,h*37.+g*1.6));
      col=mix(col,vec3(.009,.024,.044)+vec3(.035,.065,.086)*weather*weather+vec3(.019,.052,.082)*exp(-abs(h)*19.),land*.78);
      float streak=fbm(vec2(q.x*27.+weather*3.5,h*86.+weather*5.));
      col+=land*vec3(.015,.026,.037)*smoothstep(.40,.70,streak)*exp(-abs(h+.075)*8.);
      col+=vec3(.028,.053,.065)*exp(-abs(h)*270.)*(.18+weather*.65);
      col+=texture2D(stars,uv).rgb*(1.-land*.94)*(.22+.21*uv.y);
      col*=.75+.25*smoothstep(.08,.47,uv.x);gl_FragColor=vec4(col,1.);
    }` });
    const sky = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
    sky.frustumCulled = false;
    sky.renderOrder = -300;
    scene.add(sky);
    return mat.uniforms;
}

export function ocean(root: T.Group) {
    const shape = new T.RingGeometry(.0001, 13.65, 144, 48);
    shape.rotateX(-Math.PI / 2);
    const wave = `
    float heightAt(vec2 p,float t){
      return .046*sin(p.x*1.66+p.y*.81+t*.81)+.031*sin(p.y*2.79-p.x*.73-t*.74)+.020*sin(p.x*4.3+p.y*2.7+1.5*sin(p.y*.72+t*.31)+t*1.12);
    }`;
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uMode: { value: 0 }, uEye: { value: new T.Vector3(.3, .25, .9) } },
        vertexShader: `varying vec3 w;uniform float uTime;${wave}
      void main(){w=position;w.y+=heightAt(w.xz,uTime);gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);}`,
        fragmentShader: `varying vec3 w;uniform float uTime,uMode;uniform vec3 uEye;${wave}${glnoise}
      void main(){vec2 p=w.xz;float r=length(p),t=uTime;
      float small=fbm(p*2.8+vec2(t*.12,-t*.08));
      float dx=heightAt(p+vec2(.035,0),t)-heightAt(p-vec2(.035,0),t);
      float dz=heightAt(p+vec2(0,.035),t)-heightAt(p-vec2(0,.035),t);
      vec3 n=normalize(vec3(-dx*1.75+(small-.5)*.024,.07,-dz*1.75));
      vec3 eye=normalize(uEye),sun=normalize(vec3(.68,.48,-.56));vec3 h=sun+eye,halfDir=h/max(length(h),.00001);
      float fres=pow(max(1.-clamp(dot(n,eye),0.,1.),.00001),3.);
      float glint=pow(max(dot(n,halfDir),.00001),76.);
      float fine=fbm(vec2(p.x*1.7,p.y*4.8)+small*2.);
      float shelf=1.-smoothstep(6.,13.5,r);
      vec3 c=mix(vec3(.009,.075,.120),vec3(.014,.223,.238),shelf*.82+.16*fine);
      c*=.55+fine*.92;c+=vec3(.025,.115,.165)*fres;
      float foam=exp(-abs(r-9.1+.38*sin(atan(p.y,p.x)*6.)) * 3.1)*smoothstep(.48,.68,small);
      c+=vec3(.24,.46,.45)*foam;c+=vec3(1.5,.95,.37)*glint*(.35+smoothstep(-2.,8.,p.x));
      c+=vec3(.09,.19,.23)*smoothstep(.63,.85,fine)*(.3+fres);
      float lamp=0.;for(int i=0;i<6;i++){float a=float(i)*1.0472;vec2 l=vec2(cos(a),sin(a))*8.1;
        vec2 d=p-l;lamp+=exp(-abs(d.x+d.y*.23)*3.-abs(d.y)*1.15)*(.16+small*.65);}
      c+=vec3(.92,.47,.13)*lamp;
      if(uMode>.5&&uMode<1.5)c=c*.49+vec3(.018,.08,.105)*fres+vec3(.17,.62,.57)*glint;
      if(uMode>1.5)c+=vec3(.52,.23,.032)*(glint+lamp*.28+exp(-abs(p.x-3.7-p.y*.37)*.38)*smoothstep(.37,.75,small)*.29);
      float edge=(1.-smoothstep(12.15,13.65,r));c*=.52+.48*edge;gl_FragColor=vec4(c,edge*.97);
    }` });
    const mesh = new T.Mesh(shape, mat);
    mesh.position.y = -.31;
    mesh.renderOrder = 1;
    root.add(mesh);
    return mat.uniforms;
}

function cloudNoise() {
    const s = 64, data = new Uint8Array(s * s * s), rng = random(551);
    for (let i = 0; i < data.length; i++)
        data[i] = rng() * 255;
    const tex = new T.Data3DTexture(data, s, s, s);
    tex.format = T.RedFormat;
    tex.type = T.UnsignedByteType;
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.wrapS = tex.wrapT = tex.wrapR = T.RepeatWrapping;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    return tex;
}

export function clouds(root: T.Group) {
    const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { uNoise: { value: cloudNoise() }, uTime: { value: 0 }, uMode: { value: 0 }, uDir: { value: new T.Vector3() } },
        vertexShader: `out vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `precision highp sampler3D;in vec3 p;out vec4 result;uniform sampler3D uNoise;uniform float uTime,uMode;uniform vec3 uDir;
    float noi(vec3 q){return texture(uNoise,q/64.).r;}
    float fractal(vec3 q){return noi(q)*.49+noi(q*2.11+9.7)*.27+noi(q*4.38+19.3)*.15+noi(q*8.94+27.2)*.09;}
    float density(vec3 pos){
      vec3 q=pos;vec2 xz=q.xz*vec2(.89,1.07);float a=atan(xz.y,xz.x);
      float phase=a+uTime*.016,rad=length(xz),s=sin(phase*3.+1.)*.56+sin(phase*5.-.5)*.38;
      float center=6.38+s+.68*sin(phase*2.);
      float ext=2.14+.64*sin(phase*3.+2.)+.46*cos(phase*7.);
      float mid=.24*sin(phase*4.)+.19*cos(phase*7.+.2);
      float h=1.07+.37*sin(phase*5.+1.)+.20*cos(phase*7.);
      vec2 profile=vec2((rad-center)/max(.65,ext),(q.y-mid)/max(.46,h));
      float shell=1.-length(profile);if(shell<-.95)return 0.;
      float n=fractal(q*vec3(1.04,1.3,1.04)+vec3(uTime*.068,8.,-uTime*.05));
      return max(0.,shell*.76+(n-.46)*2.55);
    }
    void main(){
      vec3 rd=normalize(uDir);vec3 side=vec3(rd.x>=0.?1.:-1.,rd.y>=0.?1.:-1.,rd.z>=0.?1.:-1.);
      vec3 farT=(side*vec3(12.6,3.12,10.8)-p)/(side*max(abs(rd),vec3(.00001)));
      float dist=max(0.,min(min(farT.x,farT.y),farT.z));if(dist<.006)discard;
      float stepSize=dist/48.;vec3 sun=normalize(vec3(.72,.48,-.38));
      vec3 warm=vec3(1.29,.83,.46),shade=vec3(.063,.113,.204);
      if(uMode>.5&&uMode<1.5){warm=vec3(.44,.64,.84);shade=vec3(.057,.092,.218);}
      if(uMode>1.5){warm=vec3(1.48,.94,.40);shade=vec3(.14,.14,.23);}
      float trans=1.;vec3 acc=vec3(0.);
      float jitter=fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))*52.9829);
      for(int i=0;i<48;i++){vec3 q=p+rd*(float(i)+.30+jitter*.4)*stepSize;float d=density(q);if(d>.009){
        float ahead=density(q+sun*.76),farD=density(q+sun*1.75);
        float light=clamp(.39+(d-ahead)*.64+(d-farD)*.30+q.y*.12+q.x*.018,.02,1.);
        vec3 col=mix(shade,warm,light*light);col+=vec3(.078,.101,.135)*smoothstep(.32,1.,q.y);
        float alpha=1.-exp(-d*stepSize*1.48);acc+=trans*alpha*col;trans*=1.-alpha;if(trans<.013)break;
      }}if(trans>.997)discard;result=vec4(acc/max(1.-trans,.00001),1.-trans);
    }` });
    const mesh = new T.Mesh(new T.BoxGeometry(25.2, 6.24, 21.6), mat);
    mesh.renderOrder = 4;
    root.add(mesh);
    return mat.uniforms;
}

export function corona(root: T.Group) {
    const uniforms = { uTime: { value: 0 }, uMode: { value: 0 } };
    const mat = new T.ShaderMaterial({ uniforms, vertexShader: vertexPass, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        fragmentShader: `varying vec2 vUv;uniform float uTime,uMode;${glnoise}
    void main(){vec2 p=(vUv-.5)*2.;float d=length(p),a=atan(p.y,p.x);
    float disc=1.-smoothstep(.125,.136,d);float detail=fbm(p*44.+uTime*.043);
    float ray=.40+.60*fbm(vec2(cos(a),sin(a))*19.+uTime*.035);
    float crown=exp(-abs(d-.136)*31.)*(.45+.9*ray);
    float glow=exp(-d*5.1)*(1.-smoothstep(.75,1.,d));float fil=exp(-max(0.,d-.13)*13.)*ray*ray;
    vec3 c=vec3(1.52,.91,.30)*(disc*(1.13+.54*detail))+vec3(1.42,.61,.16)*crown+vec3(.39,.17,.056)*glow+vec3(.75,.34,.10)*fil;
    c+=vec3(.21,.11,.032)*exp(-abs(p.y)*190.)*exp(-abs(p.x)*4.)*(1.-smoothstep(.77,1.,d));
    if(uMode>.5&&uMode<1.5)c*=vec3(.22,.34,.57);if(uMode>1.5)c*=vec3(1.25,1.08,.92);
    gl_FragColor=vec4(c,1.);}` });
    const m = new T.Mesh(new T.PlaneGeometry(17, 17), mat);
    m.renderOrder = -4;
    root.add(m);
    return { m, uniforms };
}

export function auroras(parent: T.Group) {
    const root = group(parent), uniforms = { uTime: { value: 0 } };
    for (let k = 0; k < 3; k++) {
        const geo = new T.PlaneGeometry(1, 1, 100, 18), mat = new T.ShaderMaterial({ uniforms: { ...uniforms, uLayer: { value: k } }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
            vertexShader: `varying vec2 vUv;uniform float uTime,uLayer;void main(){vUv=uv;
      float a=uv.x*4.5+uLayer*2.21+uTime*.029;float rad=8.0+uLayer*1.55+sin(a*2.7+uTime*.18)*1.29+sin(a*8.+uTime*.22)*.35;
      float y=14.8+uv.x*10.+uLayer*1.46+sin(a*2.)*1.46+sin(a*8.2)*.29+uv.y*(3.95+1.43*sin(a*3.));
      vec3 q=vec3(cos(a)*rad,y,sin(a)*rad*.77);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
            fragmentShader: `varying vec2 vUv;uniform float uTime,uLayer;${glnoise}
      void main(){float x=vUv.x,y=vUv.y;float strand=fbm(vec2(x*190.+uTime*.15,y*1.8+uLayer));
      float hem=.052+.056*noise2(vec2(x*91.,uTime*.3+uLayer));
      float line=exp(-max(0.,y-hem)*3.7)*smoothstep(0.,hem,y)*(.25+strand*1.48)+exp(-abs(y-hem)*25.)*.20;
      float ends=smoothstep(0.,.15,x)*(1.-smoothstep(.78,1.,x));
      vec3 col=mix(vec3(.024,.76,.43),vec3(.52,.14,1.02),smoothstep(.02,.64,y+.25*sin(x*9.+uLayer)));
      gl_FragColor=vec4(col,line*ends*(.35+.65*strand));}` });
        const mesh = new T.Mesh(geo, mat);
        mesh.frustumCulled = false;
        mesh.renderOrder = 5;
        root.add(mesh);
    }
    return { root, uniforms };
}

export function beam(parent: T.Group, width: number, color: T.Color, opacity: number) {
    const uniforms = { uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uWidth: { value: width }, uColor: { value: color }, uGain: { value: opacity }, uTime: { value: 0 }, uEye: { value: new T.Vector3(0, 0, 1) } };
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms,
        vertexShader: `varying vec2 vUv;uniform vec3 uA,uB,uEye;uniform float uWidth;void main(){vUv=uv;vec3 d=uB-uA;vec3 cr=cross(d,uEye);vec3 side=cr/max(length(cr),.00001);vec3 p=mix(uA,uB,uv.x)+(uv.y-.5)*2.*uWidth*side;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec2 vUv;uniform vec3 uColor;uniform float uGain,uTime;void main(){float d=abs(vUv.y-.5)*2.;float g=exp(-d*7.)+.23*exp(-d*2.5);float dash=.80+.2*sin(vUv.x*34.-uTime*3.);
    gl_FragColor=vec4(uColor,g*dash*uGain*(1.-smoothstep(.8,1.,d)));}` });
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
    m.frustumCulled = false;
    m.renderOrder = 7;
    parent.add(m);
    return uniforms;
}
