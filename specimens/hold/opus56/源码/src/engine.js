// ───────────────────────── 引擎：同一批粒子，从头到尾 ─────────────────────────
const Q = new URLSearchParams(location.search);
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
if (!gl || !gl.getExtension('EXT_color_buffer_float')) { document.body.classList.add('nogl'); throw new Error('need webgl2 float'); }
gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');

const MOBILE = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
const SIDE = +(Q.get('n') || (MOBILE ? 512 : 1024));
const COUNT = SIDE * SIDE;

const VS_QUAD = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1);} `;

const GLSL_LIB = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265359
#define TAU 6.28318530718
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float h1(uint i,uint k){ return float(pcg(i*1973u+k*9277u+26699u)>>8u)/16777216.0; }
uint RS;
float rnd(){ RS=pcg(RS); return float(RS>>8u)/16777216.0; }
vec3 rnd3(){ return vec3(rnd(),rnd(),rnd()); }
vec2 g2(){ float r=sqrt(-2.*log(rnd()+1e-7)),a=TAU*rnd(); return r*vec2(cos(a),sin(a)); }
vec3 g3(){ return vec3(g2(),g2().x); }
vec3 dirU(){ float z=rnd()*2.-1.,a=TAU*rnd(),r=sqrt(max(0.,1.-z*z)); return vec3(r*cos(a),z,r*sin(a)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec3 gh(ivec3 p){ uint h=pcg(uint(p.x)*73856093u ^ pcg(uint(p.y)*19349663u ^ pcg(uint(p.z)*83492791u)));
  return vec3(float(h&1023u),float((h>>10u)&1023u),float((h>>20u)&1023u))/511.5-1.; }
vec4 noised(vec3 x){ ivec3 i=ivec3(floor(x)); vec3 w=fract(x);
  vec3 u=w*w*w*(w*(w*6.-15.)+10.), du=30.*w*w*(w*(w-2.)+1.);
  vec3 ga=gh(i),gb=gh(i+ivec3(1,0,0)),gc=gh(i+ivec3(0,1,0)),gd=gh(i+ivec3(1,1,0)),ge=gh(i+ivec3(0,0,1)),gf=gh(i+ivec3(1,0,1)),gg=gh(i+ivec3(0,1,1)),gk=gh(i+ivec3(1,1,1));
  float va=dot(ga,w),vb=dot(gb,w-vec3(1,0,0)),vc=dot(gc,w-vec3(0,1,0)),vd=dot(gd,w-vec3(1,1,0)),ve=dot(ge,w-vec3(0,0,1)),vf=dot(gf,w-vec3(1,0,1)),vg=dot(gg,w-vec3(0,1,1)),vh=dot(gk,w-vec3(1,1,1));
  return vec4(va+u.x*(vb-va)+u.y*(vc-va)+u.z*(ve-va)+u.x*u.y*(va-vb-vc+vd)+u.y*u.z*(va-vc-ve+vg)+u.z*u.x*(va-vb-ve+vf)+(-va+vb+vc-vd+ve-vf-vg+vh)*u.x*u.y*u.z,
   ga+u.x*(gb-ga)+u.y*(gc-ga)+u.z*(ge-ga)+u.x*u.y*(ga-gb-gc+gd)+u.y*u.z*(ga-gc-ge+gg)+u.z*u.x*(ga-gb-ge+gf)+(-ga+gb+gc-gd+ge-gf-gg+gk)*u.x*u.y*u.z
   +du*(vec3(vb,vc,ve)-va+u.yzx*vec3(va-vb-vc+vd,va-vc-ve+vg,va-vb-ve+vf)+u.zxy*vec3(va-vb-ve+vf,va-vb-vc+vd,va-vc-ve+vg)+u.yzx*u.zxy*(-va+vb+vc-vd+ve-vf-vg+vh))); }
uniform int uN; // 恒为 1：让编译器无法展开循环
float noise(vec3 p){ return noised(p).x; }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5*uN;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
`;

function compile(type, src, name) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) || ''; console.error('SHADER ' + name + ': ' + log.slice(0, 900)); throw new Error(name + ' ' + log.slice(0, 400));
  } return s;
}
function program(vs, fs, name) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs, name + '.v')); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs, name + '.f'));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link ' + gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); const k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type }; }
  return { p, u };
}
function use(pr, vals) {
  gl.useProgram(pr.p); let unit = 0; if (pr.u.uN) gl.uniform1i(pr.u.uN.l, 1);
  for (const k in pr.u) {
    const { l, t } = pr.u[k], v = vals[k]; if (v === undefined) continue;
    if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); }
    else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v);
    else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v);
    else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v);
  }
}
function tex(w, h, ifmt, fmt, type, data, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function fbo(texs, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  return f;
}
const mk3 = (a, b, c) => {
  const T = [a, b, c].map(f => tex(SIDE, SIDE, f, gl.RGBA, f === gl.RGBA32F ? gl.FLOAT : gl.HALF_FLOAT)); return { t: T, f: fbo(T) };
};
let st = [mk3(gl.RGBA32F, gl.RGBA16F, gl.RGBA16F), mk3(gl.RGBA32F, gl.RGBA16F, gl.RGBA16F)];
let slot = [mk3(gl.RGBA32F, gl.RGBA16F, gl.RGBA16F), mk3(gl.RGBA32F, gl.RGBA16F, gl.RGBA16F)];
const vao = gl.createVertexArray(); gl.bindVertexArray(vao);

// ── 模拟 ──
const SIM_FS = GLSL_LIB + `
layout(location=0) out vec4 oP; layout(location=1) out vec4 oV; layout(location=2) out vec4 oC;
uniform sampler2D uP,uV,uC,uA0,uA1,uB0,uB1;
uniform float uMorph,uStag,uK,uZeta,uDrag,uCurl,uCurlF,uSwirl,uSwA,uImp,uImpUp,uDt,uT,uBeat,uPull,uLift,uColK,uReset,uPtrF;
uniform vec3 uRO,uRD,uHeart; uniform int uAA,uAB; uniform float uGone;
vec3 anim(vec3 p,int m,uint id){
  float h=h1(id,1u), g=h1(id,0u);
  if(m==2){ float r=length(p); vec3 d=p/max(r,1e-4); float n=noise(d*3.+uT*.25); p+=d*n*.05*smoothstep(.9,1.,r); if(r>1.03){ p=d*(1.+(r-1.)*(1.+.25*sin(uT*.7+h*6.))); } }
  if(m==3){ if(g<.70){ float a=(1.7-p.x)/4.2; a=a*a; p.y+=.34*a*sin(p.x*1.15+uT*1.15)-.05*sin(uT*1.15); if(abs(p.z)>.42&&p.x>-1.6){ float w=(abs(p.z)-.42); p.y+=w*.55*sin(uT*1.15+1.2); } }
    else if(p.y>1.7){ p.y+=.10*sin(p.x*1.7+uT*.9)+.08*sin(p.z*2.1-uT*.7+p.x)+.05*sin(p.x*4.1+p.z*3.+uT*1.6); }
    else { p.x=mod(p.x-uT*.16+7.,14.)-7.; p+=.08*vec3(sin(uT*.4+h*40.),cos(uT*.33+h*70.),sin(uT*.27+h*90.)); } }
  if(m==4){ if(g>=.785&&g<.80){ float s=fract(uT*.045+h); p.y=mix(1.9,-1.02,s); p.x+=.5*s*2.2+.16*sin(uT*1.3+h*50.); p.z+=.16*cos(uT*1.1+h*80.);} else { float s=max(0.,p.y+1.)*.018; p.x+=s*sin(uT*.8+p.y*.7+p.z)+s*.4*sin(uT*2.3+p.x*3.); p.z+=s*.6*cos(uT*.7+p.x); } }
  if(m==6){ p*=1.+.012*sin(uT*1.1); vec3 q=p-uHeart; p+=normalize(q+1e-4)*uBeat*.05*exp(-dot(q,q)*9.); if(g>.80) p+=.05*vec3(sin(uT*.3+h*30.),cos(uT*.26+h*60.),sin(uT*.22+h*80.)); }
  if(m==7){ if(g<.60){ p.y+=.004*sin(uT*1.3+step(.36,g)*1.4)*smoothstep(-.6,.6,p.y); } else if(g<.80){ float s=max(0.,p.y+.86); p.x+=s*.55*sin(uT*1.2+p.x*1.3+p.z*.7); p.z+=s*.3*cos(uT*.9+p.x); } }
  if(m==8){ p*=1.+.010*sin(uT*1.1); vec3 q=p-uHeart; p+=normalize(q+1e-4)*uBeat*.035*exp(-dot(q,q)*14.); p.y+=.03*sin(uT*.6); }
  if(m==9){ p+=.25*vec3(sin(uT*.13+h*30.),cos(uT*.11+h*60.),sin(uT*.09+h*80.)); }
  return p; }
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); uint id=uint(c.x)+uint(c.y)*uint(textureSize(uP,0).x);
  vec4 P=texelFetch(uP,c,0),V=texelFetch(uV,c,0),C=texelFetch(uC,c,0);
  vec4 A=texelFetch(uA0,c,0),B=texelFetch(uB0,c,0),Ac=texelFetch(uA1,c,0),Bc=texelFetch(uB1,c,0);
  float g=h1(id,0u),h=h1(id,2u),h3=h1(id,3u);
  float m=clamp(uMorph*(1.+uStag)-uStag*h,0.,1.); m=m*m*(3.-2.*m);
  vec3 ta=anim(A.xyz,uAA,id), tb=m>0.?anim(B.xyz,uAB,id):ta;
  vec3 T=mix(ta,tb,m); float mm=4.*m*(1.-m);
  if(mm>0.&&uSwirl!=0.) { vec3 ax=normalize(mix(vec3(0,1,0),normalize(vec3(h1(id,11u),h1(id,12u),h1(id,13u))-.5),uSwA)); float an=uSwirl*mm*(.4+.6*h3),cs=cos(an),sn=sin(an); T=T*cs+cross(ax,T)*sn+ax*dot(ax,T)*(1.-cs); }
  float gone=0.;
  if(uGone>0. && g>=.36 && g<.60){ // 先松手的那个人：从头顶开始，化作光往上走
    float top=1.-clamp((A.y+.9)/1.75,0.,1.); gone=smoothstep(0.,.35,uGone*1.6-top*.8-h*.35);
    float w1=h1(id,14u)-.5,w2=(h1(id,15u)+h1(id,16u)+h1(id,17u)-1.5); vec3 mc=normalize(vec3(-.10,.30,-1.)),mt=normalize(vec3(.62,.80,.22)),mx=normalize(cross(mc,mt)); vec3 up=normalize(mc+mt*(w1+.38)*1.7+mx*w2*.13)*(4.5+10.*h); T=mix(T,up+.25*vec3(sin(uT*.2+h*30.),cos(uT*.17+h3*40.),0),gone); Bc=mix(Bc,vec4(mix(vec3(.5,.66,1.),vec3(1.,.85,.7),h3)*(.42+5.*pow(h1(id,18u),16.)),1),gone); Ac=mix(Ac,Bc,gone); }
  float dt=uDt; vec3 F=vec3(0);
  float k=uK*(.55+.9*h3)*mix(1.,.05,gone);
  F+=k*(T-P.xyz);
  float cd=2.*sqrt(max(k,1e-4))*uZeta+uDrag;
  float amp=uCurl+mm*.0+gone*.5;
  if(amp>0.){ vec3 q=P.xyz*uCurlF+vec3(0,uT*.07,0); vec3 a=noised(q).yzw,b=noised(q*1.13+31.7).yzw; F+=cross(a,b)*amp*(.5+h); }
  F.y+=uLift*(.3+h);
  F-=P.xyz*uPull;
  if(uPtrF!=0.){ vec3 r=P.xyz-uRO; r-=uRD*dot(r,uRD); float d2=dot(r,r); vec3 n=r/sqrt(d2+1e-4); F+=(n*.6+cross(uRD,n))*uPtrF*exp(-d2*9.); }
  V.xyz+=F*dt; V.xyz*=exp(-cd*dt);
  if(uImp>0.){ vec3 d=normalize(P.xyz+(rnd3()-.5)*.0+(vec3(h,h3,h1(id,5u))-.5)*.05+1e-5); vec3 q=normalize(vec3(h1(id,6u),h1(id,7u),h1(id,8u))-.5); d=normalize(d+q*.35);
    float s=.25+1.1*pow(h1(id,4u),.6); s*=1.+.7*noise(d*3.1+uT); V.xyz+=d*uImp*s; V.y+=uImpUp*h; }
  P.xyz+=V.xyz*dt;
  if(uReset>.5){ P.xyz=T; V.xyz=vec3(0); }
  if((uAA==4||uAA==3)&&distance(P.xyz,T)>2.4&&uMorph<=0.){ P.xyz=T; V.xyz=vec3(0); }
  float cr=uReset>.5?1.:1.-exp(-uColK*dt);
  P.w=mix(P.w,mix(A.w,B.w,m),cr); C=mix(C,mix(Ac,Bc,m),cr); V.w=gone;
  oP=P; oV=V; oC=C;
}`;

// ── 粒子绘制 ──
const PT_VS = GLSL_LIB + `
uniform sampler2D uP,uV,uC,uA2,uB2; uniform mat4 uView,uProj; uniform mat3 uModel; uniform vec3 uCam,uLight,uHeart,uTint;
uniform float uPx,uMaxR,uMorph,uStag,uFocus,uApt,uDepth,uBias,uAmb,uRim,uDiff,uNorm,uPlasma,uT,uMolten,uBeat,uHeartI,uHeartR,uGain,uScale,uSizeK,uTwk,uFog,uSpeedC;
out vec3 vC; out float vR;
void main(){
  ivec2 c=ivec2(gl_VertexID%${SIDE},gl_VertexID/${SIDE}); uint id=uint(gl_VertexID);
  vec4 P=texelFetch(uP,c,0),V=texelFetch(uV,c,0),C=texelFetch(uC,c,0);
  float h=h1(id,2u); float m=clamp(uMorph*(1.+uStag)-uStag*h,0.,1.); m=m*m*(3.-2.*m);
  vec4 na=texelFetch(uA2,c,0),nb=texelFetch(uB2,c,0); vec4 N4=mix(na,nb,m); vec3 n0=N4.xyz; float nl=length(n0)*(1.-V.w);
  vec3 N=uModel*(nl>.01?normalize(n0):vec3(0,1,0));
  vec3 wp=uModel*(P.xyz*uScale); vec4 vp=uView*vec4(wp,1); float z=-vp.z;
  gl_Position=vec4(2,2,2,1); gl_PointSize=1.; vC=vec3(0); vR=1.;
  if(z<.06) return;
  float s=P.w*uSizeK*uPx/z;
  if(uDepth>.5){ if(nl*N4.w<.85) return; float r=max(1.6,s*1.7); r=min(r,28.); vp.z-=0.; gl_Position=uProj*vp; gl_PointSize=r*2.; return; }
  float coc=uApt*abs(z-uFocus)/z*uPx*.02; float r=sqrt(s*s+coc*coc); r=clamp(r,.8,uMaxR);
  vec3 col=max(C.rgb,0.); vec3 vd=normalize(uCam-wp);
  float ndl=dot(N,uLight),ndv=dot(N,vd);
  float rim=pow(1.-clamp(ndv,0.,1.),3.); vec3 lit=vec3(uAmb+uDiff*max(ndl,0.)+uRim*rim*(.35+.65*smoothstep(-.6,.6,ndl)));
  float e=C.a; vec3 k0=lit,k2=vec3(smoothstep(.06,-.2,ndl)); vec3 k=e<1.?mix(k0,vec3(1),e):mix(vec3(1),k2,e-1.);
  float sh=clamp(nl,0.,1.); vec3 c1=col*mix(vec3(1),k*smoothstep(-.12,.1,ndv),sh);
  if(uPlasma>0.){ vec3 q=n0*5.; vec4 a=noised(q+vec3(0,uT*.22,0)); float b=noise(q*2.6+a.yzw*.35+uT*.3); float gk=smoothstep(-.55,.75,a.x*.8+b*.9); c1*=mix(1.,.12+2.6*gk*gk*gk+.25,uPlasma*sh); }
  if(uMolten>0.){ float a=fbm(n0*2.6+3.); float cr=pow(1.-min(1.,abs(a)*3.6),3.); vec3 lava=vec3(1.6,.42,.08)*(.10+2.2*cr)*smoothstep(-.12,.1,ndv); c1=mix(c1,lava*.5,uMolten*sh*N4.w); }
  if(uHeartI>0.){ vec3 q=P.xyz-uHeart; float d=dot(q,q)/(uHeartR*uHeartR); c1+=vec3(1.,.13,.07)*uHeartI*(.35+1.6*uBeat)*(exp(-d*3.)*1.2+.09*exp(-d*.55))*(.35+.65*sh); }
  if(uSpeedC>0.){ float sp=length(V.xyz); c1*=1.+uSpeedC*min(sp,6.); }
  if(uTwk>0.&&sh<.1) c1*=1.+uTwk*sin(uT*(1.5+4.*h)+h*90.);
  c1*=mix(vec3(1),uTint,step(.0,1.)); if(uFog>0.) c1*=exp(-max(0.,z-2.)*uFog);
  c1*=smoothstep(.06,.5,z);
  vC=c1*uNorm*uGain*(s*s)/(r*r); vR=r;
  if(max(vC.r,max(vC.g,vC.b))<.00012) return;
  vp.z+=uBias; gl_Position=uProj*vp; vec4 q=uProj*vp; gl_Position=q; gl_PointSize=r*2.+1.;
}`;
const PT_FS = `#version 300 es
precision highp float; in vec3 vC; in float vR; out vec4 o; uniform float uDepth;
void main(){ vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); if(uDepth>.5){ if(d>1.) discard; o=vec4(0); return; }
 float a=vR>4.?smoothstep(1.,.72,d)*(.72+.55*d):exp(-d*2.6)*1.35-.1; if(a<=0.) discard; o=vec4(min(vC*a,vec3(60.)),1); }`;

// ── 后期 ──
const ACC_FS = `#version 300 es
precision highp float; uniform sampler2D uCur,uPrev; uniform float uTrail; in vec2 uv; out vec4 o;
void main(){ vec3 a=texture(uCur,uv).rgb,b=texture(uPrev,uv).rgb; vec3 c=mix(a,b,uTrail); if(any(isnan(c))||any(isinf(c))) c=vec3(0); o=vec4(min(c,vec3(300.)),1);} `;
const DOWN_FS = `#version 300 es
precision highp float; uniform sampler2D uS; uniform vec2 uTx; uniform float uFirst; in vec2 uv; out vec4 o;
vec3 t(vec2 d){ vec3 c=texture(uS,uv+d*uTx).rgb; return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.05):c; }
void main(){ vec3 c=t(vec2(0))*.125; c+=(t(vec2(-1,-1))+t(vec2(1,-1))+t(vec2(-1,1))+t(vec2(1,1)))*.125;
 c+=(t(vec2(-2,-2))+t(vec2(2,-2))+t(vec2(-2,2))+t(vec2(2,2)))*.03125; c+=(t(vec2(0,-2))+t(vec2(0,2))+t(vec2(-2,0))+t(vec2(2,0)))*.0625; o=vec4(c,1);} `;
const UP_FS = `#version 300 es
precision highp float; uniform sampler2D uS; uniform vec2 uTx; uniform float uW; in vec2 uv; out vec4 o;
void main(){ vec3 c=texture(uS,uv).rgb*4.; vec2 d=uTx; c+=(texture(uS,uv+vec2(d.x,0)).rgb+texture(uS,uv-vec2(d.x,0)).rgb+texture(uS,uv+vec2(0,d.y)).rgb+texture(uS,uv-vec2(0,d.y)).rgb)*2.;
 c+=texture(uS,uv+d).rgb+texture(uS,uv-d).rgb+texture(uS,uv+vec2(d.x,-d.y)).rgb+texture(uS,uv+vec2(-d.x,d.y)).rgb; o=vec4(c/16.*uW,1);} `;
const FIN_FS = `#version 300 es
precision highp float; uniform sampler2D uS,uB,uB1; uniform vec2 uCtr; uniform vec3 uBg,uGrade; uniform float uAsp,uBloom,uExpo,uRays,uFlash,uT,uCA,uLens,uFade,uGrain,uSat; uniform vec4 uShock; in vec2 uv; out vec4 o;
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 a=vec2(uAsp,1); vec2 c=(uv-uCtr)*a; float d=length(c)+1e-5; vec2 n=c/d; vec2 q=uv;
 float w=exp(-pow((d-uShock.x)/uShock.z,2.))*uShock.y; q-=n/a*w*.09; q-=n/a*uLens*.05*exp(-d*d*10.)*d/(d+.06);
 vec2 e=(uv-.5); float ca=uCA*(.0012+.006*dot(e,e))+w*.012;
 vec3 s=vec3(texture(uS,q+e*ca*2.).r,texture(uS,q).g,texture(uS,q-e*ca*2.).b);
 vec3 b=vec3(texture(uB,q+e*ca*4.).r,texture(uB,q).g,texture(uB,q-e*ca*4.).b);
 vec3 x=s+b*uBloom;
 if(uRays>0.){ vec3 r=vec3(0); vec2 st=(uCtr-q)/22.; vec2 p=q+st*hs(gl_FragCoord.xy+uT); float k=1.; for(int i=0;i<22;i++){ r+=texture(uB1,p).rgb*k; p+=st; k*=.93; } x+=r/22.*uRays; }
 x+=uBg*(1.-.75*smoothstep(.0,1.1,length(e*a)));
 x*=uGrade; float l=dot(x,vec3(.3,.59,.11)); x=max(mix(vec3(l),x,uSat),0.);
 x=x*uExpo*(1.+w*.6); x*=1.-.55*smoothstep(.35,1.05,length(e*vec2(1.25,1.15)*1.25));
 x+=uFlash*vec3(1.,.96,.9)*(1.+3.*exp(-d*d*3.));
 x=aces(x); x=pow(x,vec3(1./2.2)); x=mix(vec3(0),x,uFade);
 x+=(hs(gl_FragCoord.xy+fract(uT)*517.)-.5)*uGrain; o=vec4(x,1);} `;

const progSim = program(VS_QUAD, SIM_FS, 'sim'), progPt = program(PT_VS, PT_FS, 'pt'), progAcc = program(VS_QUAD, ACC_FS, 'acc'),
  progDown = program(VS_QUAD, DOWN_FS, 'down'), progUp = program(VS_QUAD, UP_FS, 'up'), progFin = program(VS_QUAD, FIN_FS, 'fin');

let RW = 0, RH = 0, fresh = 1, rt = {}, renderScale = +(Q.get('rs') || 1);
function resize(force) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let w = innerWidth * dpr, h = innerHeight * dpr; const cap = Math.sqrt((MOBILE ? 1.4e6 : 3.7e6) / (w * h)); const k = Math.min(1, cap) * renderScale;
  w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k));
  if (!force && w === RW && h === RH) return; RW = canvas.width = w; RH = canvas.height = h; fresh = 1;
  for (const k in rt) { (rt[k].ts || []).forEach(t => gl.deleteTexture(t)); (rt[k].fs || []).forEach(f => gl.deleteFramebuffer(f)); if (rt[k].d) gl.deleteRenderbuffer(rt[k].d); }
  const H = (w, h) => tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR);
  const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  const s = H(w, h), a0 = H(w, h), a1 = H(w, h);
  rt = { s: { ts: [s], fs: [fbo([s], d)], d }, a: { ts: [a0, a1], fs: [fbo([a0]), fbo([a1])], i: 0 }, dn: { ts: [], fs: [], z: [] }, up: { ts: [], fs: [] } };
  let bw = w, bh = h; for (let i = 0; i < 7; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); const t = H(bw, bh), u = H(bw, bh); rt.dn.ts.push(t); rt.dn.fs.push(fbo([t])); rt.dn.z.push([bw, bh]); rt.up.ts.push(u); rt.up.fs.push(fbo([u])); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
addEventListener('resize', () => resize());

// ── 可被剧本推动的一切参数 ──
const P = {
  morph: 0, stag: .6, k: 6, zeta: .9, drag: 0, curl: .15, curlF: .6, swirl: 0, swA: .3, pull: 0, lift: 0, colK: 2, gone: 0, animA: 0, animB: 0,
  yaw: 0, pitch: 0, dist: 6, tx: 0, ty: 0, tz: 0, roll: 0, fov: 45, focus: 0, apt: 0, spin: 0, spinV: 0, yawV: 0, tilt: 0,
  gain: 1, scale: 1, sizeK: 1, amb: .15, diff: .9, rim: 1.2, plasma: 0, molten: 0, heartI: 0, heartR: .3, hx: 0, hy: 0, hz: 0, twk: 0, fog: 0, speedC: 0,
  lx: .4, ly: .6, lz: .6, tr: 1, tg: 1, tb: 1, bgr: 0, bgg: 0, bgb: 0, gr: 1, gg: 1, gb: 1, sat: 1.05, maxR: 26, bias: .035,
  trail: 0, bloom: .22, expo: 1, rays: 0, flash: 0, ca: .7, lens: 0, fade: 1, grain: .035, shR: 9, shA: 0, shW: .06, shV: 0, shake: 0, solid: 1,
};
const ptr = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, on: 0 };
let impulse = 0, impulseUp = 0, resetFlag = 1, T = 0, beatV = 0;

const V3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); } };
let camS = {};
function camera() {
  const asp = RW / RH, sh = P.shake;
  const yaw = P.yaw + ptr.sx * .16 + sh * Math.sin(T * 47) * .012, pit = Math.max(-1.5, Math.min(1.5, P.pitch + ptr.sy * .10 + sh * Math.cos(T * 53) * .012));
  let fv = P.fov * Math.PI / 180; const minH = 50 * Math.PI / 180; const hf = 2 * Math.atan(Math.tan(fv / 2) * asp); if (hf < minH) fv = 2 * Math.atan(Math.tan(minH / 2) / asp);
  const t = [P.tx, P.ty, P.tz], f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)];
  const eye = [t[0] + f[0] * P.dist, t[1] + f[1] * P.dist, t[2] + f[2] * P.dist];
  let r = V3.norm(V3.cross([0, 1, 0], f)), u = V3.cross(f, r); const cr = Math.cos(P.roll), sr = Math.sin(P.roll);
  const r2 = r.map((x, i) => x * cr + u[i] * sr), u2 = u.map((x, i) => x * cr - r[i] * sr);
  const view = new Float32Array([r2[0], u2[0], f[0], 0, r2[1], u2[1], f[1], 0, r2[2], u2[2], f[2], 0, -V3.dot(r2, eye), -V3.dot(u2, eye), -V3.dot(f, eye), 1]);
  const tn = Math.tan(fv / 2), n = .04, fr = 80; const proj = new Float32Array([1 / (tn * asp), 0, 0, 0, 0, 1 / tn, 0, 0, 0, 0, -(fr + n) / (fr - n), -1, 0, 0, -2 * fr * n / (fr - n), 0]);
  const cs = Math.cos(P.spin), ss = Math.sin(P.spin), ct = Math.cos(P.tilt), stt = Math.sin(P.tilt);
  // model = Rx(tilt)*Ry(spin)
  const M = [cs, stt * ss, -ct * ss, 0, ct, stt, ss, -stt * cs, ct * cs];
  const ray = V3.norm([0, 1, 2].map(i => r2[i] * ptr.sx * tn * asp + u2[i] * -ptr.sy * tn - f[i]));
  const inv = v => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
  // 屏幕中心（目标点的投影）
  camS = { view, proj, eye, model: new Float32Array(M), px: RH / (2 * tn), ro: inv(eye).map(x => x / P.scale), rd: inv(ray) };
}
function simulate(dt) {
  const a = st[0], b = st[1];
  gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, SIDE, SIDE); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  use(progSim, { uP: a.t[0], uV: a.t[1], uC: a.t[2], uA0: slot[0].t[0], uA1: slot[0].t[1], uB0: slot[1].t[0], uB1: slot[1].t[1], uMorph: P.morph, uStag: P.stag, uK: P.k, uZeta: P.zeta, uDrag: P.drag, uCurl: P.curl, uCurlF: P.curlF, uSwirl: P.swirl, uSwA: P.swA, uImp: impulse, uImpUp: impulseUp, uDt: dt, uT: T, uBeat: beatV, uPull: P.pull, uLift: P.lift, uColK: P.colK, uReset: resetFlag, uPtrF: ptr.on * Math.min(3.5, ptr.vx * 5), uRO: camS.ro, uRD: camS.rd, uHeart: [P.hx, P.hy, P.hz], uAA: P.animA, uAB: P.animB, uGone: P.gone });
  gl.drawArrays(gl.TRIANGLES, 0, 3); impulse = 0; impulseUp = 0; resetFlag = 0; st = [b, a];
}
function render() {
  resize(); const s = st[0];
  const L = V3.norm([P.lx, P.ly, P.lz]);
  const V = { uP: s.t[0], uV: s.t[1], uC: s.t[2], uA2: slot[0].t[2], uB2: slot[1].t[2], uView: camS.view, uProj: camS.proj, uModel: camS.model, uCam: camS.eye, uLight: L, uHeart: [P.hx, P.hy, P.hz], uTint: [P.tr, P.tg, P.tb], uPx: camS.px, uMaxR: P.maxR * RH / 1000, uMorph: P.morph, uStag: P.stag, uFocus: Math.max(.1, P.dist + P.focus), uApt: P.apt, uDepth: 1, uBias: P.bias, uAmb: P.amb, uRim: P.rim, uDiff: P.diff, uNorm: 1048576 / COUNT, uPlasma: P.plasma, uT: T, uMolten: P.molten, uBeat: beatV, uHeartI: P.heartI, uHeartR: P.heartR, uGain: P.gain, uScale: P.scale, uSizeK: P.sizeK * (COUNT < 5e5 ? 1.15 : 1), uTwk: P.twk, uFog: P.fog, uSpeedC: P.speedC };
  gl.bindFramebuffer(gl.FRAMEBUFFER, rt.s.fs[0]); gl.viewport(0, 0, RW, RH); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  if (P.solid > .5) { gl.colorMask(false, false, false, false); gl.disable(gl.BLEND); use(progPt, V); gl.drawArrays(gl.POINTS, 0, COUNT); gl.colorMask(true, true, true, true); }
  gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); V.uDepth = 0; use(progPt, V); gl.drawArrays(gl.POINTS, 0, COUNT);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
  const pass = (f, w, h, pr, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); use(pr, u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const A = rt.a, j = 1 - A.i; pass(A.fs[j], RW, RH, progAcc, { uCur: rt.s.ts[0], uPrev: A.ts[A.i], uTrail: fresh ? 0 : P.trail }); fresh = 0; A.i = j; const src = A.ts[j];
  const D = rt.dn, U = rt.up; let pt = src, pw = RW, ph = RH;
  for (let i = 0; i < 7; i++) { const [w, h] = D.z[i]; pass(D.fs[i], w, h, progDown, { uS: pt, uTx: [1 / pw, 1 / ph], uFirst: i === 0 ? 1 : 0 }); pt = D.ts[i]; pw = w; ph = h; }
  // 逐级上采样叠加
  let cur = D.ts[6];
  for (let i = 5; i >= 0; i--) { const [w, h] = D.z[i], [cw, ch] = D.z[i + 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, U.fs[i]); gl.viewport(0, 0, w, h);
    use(progUp, { uS: D.ts[i], uTx: [0, 0], uW: .5 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); use(progUp, { uS: cur, uTx: [1 / cw, 1 / ch], uW: .78 }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); cur = U.ts[i]; }
  pass(null, RW, RH, progFin, { uS: src, uB: cur, uB1: U.ts[2], uCtr: [.5, .5], uBg: [P.bgr, P.bgg, P.bgb], uGrade: [P.gr, P.gg, P.gb], uAsp: RW / RH, uBloom: P.bloom, uExpo: P.expo, uRays: P.rays, uFlash: P.flash, uT: T, uCA: P.ca, uLens: P.lens, uFade: P.fade, uGrain: P.grain, uSat: P.sat, uShock: [P.shR, P.shA, P.shW, 0] });
}

// ── 形体生成（分块写进备用槽，避免卡顿） ──
const genProg = {}, genAnim = {}; let genJob = null, genExtra = {};
function genShape(name) {
  return new Promise(res => { genJob = { name, row: 0, res }; });
}
function genStep(rows) {
  if (!genJob) return; const j = genJob; const pr = genProg[j.name]; const h = Math.min(rows, SIDE - j.row);
  gl.bindFramebuffer(gl.FRAMEBUFFER, slot[1].f); gl.viewport(0, 0, SIDE, SIDE); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, j.row, SIDE, h);
  use(pr, genExtra); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); j.row += h;
  if (j.row >= SIDE) { P.animB = genAnim[j.name] || 0; genJob = null; j.res(); }
}
function commitSlot() { slot = [slot[1], slot[0]]; P.animA = P.animB; P.morph = 0; }
