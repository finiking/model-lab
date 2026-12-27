// ───────── 着色器：直接在“纸面颜色”里作画 ─────────
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);} float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s;}
const vec3 INK=vec3(.085,.088,.10);
`;
// 天就是纸。远处的一切都溶进它
const SKY = `
uniform vec3 uPap,uSkyT,uSunD,uSunC,uEye; uniform float uSunA,uWash,uTime,uFog,uFlat;
vec3 sky(vec3 d,float sk){ float h=max(d.y,0.); vec3 c=mix(uPap,uSkyT,smoothstep(.02,.62,h)); vec2 q=d.xz/(h+.22); float n=fbm(q*1.1+vec2(uTime*.02,0.)); float w=smoothstep(.42,.75,n+.12*vn(q*6.)); c*=1.-uWash*w*smoothstep(.02,.25,h)*.55;
 float s=dot(d,uSunD); c=mix(c,uSunC,sk*uSunA*(smoothstep(.9925,.9929,s)*.94+.22*pow(max(s,0.),18.))); return mix(c,uPap,uFlat); } vec3 sky(vec3 d){ return sky(d,1.); }
float fogA(float dist){ return 1.-exp(-pow(dist*uFog,1.35)); }
`;
const VS_SKY = HEAD + `uniform vec3 uX,uY,uZ; out vec3 vD; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vD=uX*p.x+uY*p.y+uZ; gl_Position=vec4(p,1.,1.); }`;
const FS_SKY = HEAD + SKY + `in vec3 vD; out vec4 o; void main(){ o=vec4(sky(normalize(vD)),0.); }`;
// ── 山 ──
const VS_MT = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=5) in vec4 aI; layout(location=6) in vec4 aJ;
uniform mat4 uVP; uniform vec3 uEye; out vec3 vN,vW,vL; out vec4 vC,vJ; out float vH;
void main(){ float c=cos(aJ.x),s=sin(aJ.x); vec3 p=vec3(aP.x*aI.w,aP.y*aJ.y,aP.z*aI.w); vL=p; vN=normalize(vec3(aN.x/aI.w,aN.y/aJ.y,aN.z/aI.w)); p.xz=mat2(c,s,-s,c)*p.xz; vN.xz=mat2(c,s,-s,c)*vN.xz; vW=p+aI.xyz; vC=aC; vJ=aJ; vH=aP.y; gl_Position=uVP*vec4(vW,1.); }`;
const FS_MT = HEAD + SKY + `
in vec3 vN,vW,vL; in vec4 vC,vJ; in float vH; out vec4 o; uniform float uCol,uWaveR,uWaveA,uMt,uDark,uGold,uKind; uniform vec3 uWave;
void main(){ vec3 wd=vW-uEye; float dist=length(wd); if(uFlat<.5&&dist<46.&&dist<20.+34.*fbm(vW.xy*.07+vW.z*.05)) discard; vec3 V=wd/dist,N=normalize(vN); vec3 bg=sky(V,smoothstep(.25,.75,fogA(dist))); float nv=abs(dot(N,V));
 float wr=length(vW.xz-uWave.xz)+30.*(vn(vW.xz*.02)-.5); float wv=uWaveA*(1.-smoothstep(uWaveR-60.,uWaveR,wr)); float col=max(uCol,wv); float ring=uWaveA*exp(-pow((wr-uWaveR+20.)/26.,2.));
 float far=smoothstep(200.,900.,dist); float a=atan(vL.z,vL.x),y=vL.y; vec3 c; float t;
 if(uKind<.5){ // 皴：竖向拉长的褶皱线
  vec2 q=vec2(a*7.+vJ.z*31.,y*.018); float n1=vn(q*vec2(2.2,1.)+vn(q*3.)*.7),n2=vn(q*vec2(6.,3.1)+9.); float cr=1.-abs(n1*2.-1.),c2=1.-abs(n2*2.-1.); float near=1.-smoothstep(120.,520.,dist);
  float lit=dot(N,normalize(vec3(-.55,.6,.35)))*.5+.5; float dry=vn(vec2(a*60.,y*.35)); t=.14+.44*smoothstep(.25,1.,vH)+.50*pow(cr,5.)+.32*pow(c2,6.)*near*(.4+.6*dry)+.40*(1.-lit); t+=.22*pow(1.-nv,2.5); float moss=smoothstep(.62,.78,vn(vec2(a*26.,y*.22))*(.62+.6*max(N.y,0.)))*near; t+=.55*moss*smoothstep(.2,.5,vH);
  t=clamp(t,0.,1.); c=mix(uPap*vec3(.97,.965,.95),INK,t*.92);
  vec3 g=mix(vec3(.70,.55,.36),vec3(.24,.55,.42),smoothstep(.16,.50,vH+.12*(n1-.5))); g=mix(g,vec3(.06,.29,.52),smoothstep(.52,.86,vH+.25*(vJ.z-.5)+.1*(n1-.5))); g*=1.12-.62*t*t; g=mix(g,vec3(.04,.12,.16),.65*pow(cr,6.)); g=mix(g,vec3(.93,.72,.30),smoothstep(.50,.92,1.-nv)*.75*near+.35*pow(c2,10.)*near); vec3 dusk=mix(vec3(.52,.13,.09),vec3(.98,.66,.26),clamp(.75*lit+.35*pow(1.-nv,2.)-.35*t,0.,1.)); g=mix(g,dusk,uGold); c=mix(c,g,col);
 } else if(uKind<1.5){ t=.72+.28*vn(vL.xz*9.); c=mix(mix(uPap,INK,t),mix(vec3(.05,.24,.20),vec3(.42,.12,.07),uGold)*(.7+.6*max(N.y,0.)),col*.92); }
 else { c=mix(mix(uPap,vC.rgb,.92),INK,.25*(1.-max(N.y,0.))); }
 c=mix(c,vec3(1.,.86,.45),clamp(ring*.85,0.,1.)); c*=1.-uDark*.45;
 float mist=smoothstep(-.02,.40,(vW.y-6.)/170.+.26*(fbm(vW.xz*.012+vec2(uTime*.05,vW.y*.01))-.5)); float f=(1.-fogA(dist))*mist*uMt; if(uKind>.5) f*=1.-smoothstep(260.,420.,dist);
 if(uKind>.5&&f<.03) discard; if(uFlat>.5&&(f<.30||fbm(vW.xz*.021)*.8+.62*vH>uMt*1.7-.18)) discard; o=vec4(mix(bg,c,f),f*exp(-dist/420.)); }`;
// ── 龙：整条龙建成“直的”，在顶点里沿着脊线弯过去 ──
const SPINE = `uniform sampler2D uSp; uniform float uThick,uLen,uYaw,uPitch,uSpeedK; const float L0=50.,NR=95.;
vec4 sp(int r,float s){ float k=clamp(s,0.,1.)*NR; int i=int(min(floor(k),NR-1.)); return mix(texelFetch(uSp,ivec2(i,r),0),texelFetch(uSp,ivec2(i+1,r),0),k-float(i)); }`;
const VS_DR = HEAD + SPINE + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; uniform float uTime,uSway; out vec3 vN,vW,vL; out vec4 vC; out float vS;
void main(){ vec3 p=aP,n=aN; float m=floor(aC.a+.5); vL=aP; vC=aC;
 if(m==4.){ float k=aC.r,ph=aC.g*6.283; float w=k*k*uSway; p.x+=w*aC.b*(sin(uTime*3.1+ph-k*3.4)*.55+sin(uTime*5.3+ph*2.-k*5.)*.25); p.y+=w*aC.b*(cos(uTime*2.7+ph*1.7-k*3.)*.45); }
 if(m==7.||m==9.){ float k=abs(p.x)-.7; if(k>0.){ float side=sign(p.x); p.z+=k*.35*sin(uTime*2.2+side*1.5+p.z*.2); p.y+=k*.25*sin(uTime*2.2+side*1.5+p.z*.2+1.); } }
 float hk=smoothstep(-2.,1.2,p.z); if(hk>0.){ p=(p+vec3(0.,0.,1.5))*(1.+.32*hk)-vec3(0.,0.,1.5); float a=uYaw*hk,b=uPitch*hk; float c=cos(a),s=sin(a); vec3 q=p-vec3(0.,0.,-1.5); q.xz=mat2(c,-s,s,c)*q.xz; n.xz=mat2(c,-s,s,c)*n.xz; c=cos(b);s=sin(b); q.yz=mat2(c,-s,s,c)*q.yz; n.yz=mat2(c,-s,s,c)*n.yz; p=q+vec3(0.,0.,-1.5); }
 float s=clamp(-p.z/L0,0.,1.); vS=s; vec3 P=sp(0,s).xyz,X=normalize(sp(1,s).xyz),Y=normalize(sp(2,s).xyz),T=cross(X,Y); float ex=p.z>0.?p.z:min(p.z+L0,0.); vec3 w=P+(X*p.x+Y*p.y+T*ex)*uThick; vN=X*n.x+Y*n.y+T*n.z; vW=w; gl_Position=uVP*vec4(w,1.); }`;
const FS_DR = HEAD + SKY + `
in vec3 vN,vW,vL; in vec4 vC; in float vS; out vec4 o; uniform float uDraw,uDCol,uEyeOn,uDark,uRim,uDrA,uGlow;
float scale(vec2 p,out float sh){ float r=floor(p.y); for(int j=1;j>=0;j--){ float k=r-float(j); vec2 q=vec2(fract(p.x+.5*mod(k,2.))-.5,p.y-k); float d=length(vec2(q.x/.63,q.y/1.42)); if(d<1.){ sh=clamp(1.-d,0.,1.); return smoothstep(.80,.93,d)+.35*smoothstep(.10,.0,abs(q.x))*smoothstep(.2,.6,d)*step(d,.8); } } sh=0.; return 1.; }
void main(){ float M=floor(vC.a+.5); vec3 wd=vW-uEye; float dist=length(wd); vec3 V=wd/dist,N=normalize(vN); if(dot(N,V)>0.) N=-N; float nv=-dot(N,V);
 // 自尾向头“长”出来
 float edge=(1.-uDraw)+.05*(fbm(vec2(vL.z*1.3,atan(vL.x,vL.y)*2.))-.5); float hs=vL.z>0.?-vL.z/50.:vS; float rv=(hs*.93+.07)-edge; if(uDraw<1.2&&rv<0.) discard; float wet=uDraw<1.2?exp(-max(rv,0.)*22.):0.;
 float a=atan(vL.x,vL.y),px=fwidth(vL.z)*2.; float t=0.; vec3 ink,c; float ln=0.,sh=0.; float under=smoothstep(2.05,2.45,abs(a));
 vec3 deep=vec3(.03,.20,.25),mid=vec3(.07,.44,.42),gold=vec3(.96,.74,.30);
 if(M==1.||M==7.){ float k=M==7.?3.2:1.55; float fade=1.-smoothstep(.25,.9,px*k); ln=scale(vec2(a*(M==7.?2.4:3.1),-vL.z*k),sh)*fade; float pl=under*(1.-step(6.5,M)); float bl=smoothstep(.78,.95,fract(-vL.z*1.25))*fade; ln=mix(ln,bl,pl);
  t=mix(.54-.34*smoothstep(.3,2.0,abs(a)),.04,pl)+.22*(1.-fade)*(1.-pl); t+=ln*.70; t-=.24*sh*(1.-pl)*fade; c=mix(mix(deep,mid,sh*.9+.1),mix(gold,vec3(.98,.93,.80),.6),pl); c=mix(c,gold,ln*(1.-pl)*.85); c=mix(c,vec3(.45,.20,.08),ln*pl*.7); }
 else if(M==2.){ float n=fbm(vL.xz*3.+vL.y*2.); t=.02+.30*n+.30*smoothstep(.55,1.2,vL.y)+.35*smoothstep(.9,.2,vL.z)*smoothstep(.35,.7,n); t+=.55*smoothstep(.16,.0,abs(vn(vec2(vL.z*4.,vL.y*6.)+n)-.5)*2.); t+=.5*smoothstep(.34,.20,length(vec2(vL.z-1.54,(vL.y-.50)*1.1)))*step(.4,abs(vL.x)); c=mix(deep,mid,n+.3*N.y); c=mix(c,gold,.35*smoothstep(.55,.8,n)); }
 else if(M==3.){ t=.55+.4*vC.r; c=mix(vec3(.80,.18,.09),gold,vC.r); }
 else if(M==4.){ float st=vn(vec2(vC.g*90.+vL.x*6.,vC.r*3.)); t=mix(.98,.40,fract(vC.g*7.3))-.30*st*vC.r; if(vC.b<1.15&&vC.r>.55&&st<(vC.r-.55)*1.6) discard; c=mix(vec3(.74,.14,.07),gold,.25+.6*vC.r*st); }
 else if(M==5.){ t=.04+.25*(1.-nv); c=vec3(.97,.94,.86)*(.75+.25*nv); }
 else if(M==9.){ t=.92-.3*nv; c=mix(vec3(.25,.12,.06),gold,.4*nv); }
 else if(M==8.){ t=.08+.45*smoothstep(.45,.7,vn(vL.yz*vec2(14.,3.)))+.4*smoothstep(1.4,.9,vL.y); c=mix(vec3(.72,.55,.32),gold,.5+.5*N.y); }
 else { // 眼：先是空白，点了才亮
  vec3 q=vL-vC.rgb; vec2 e=vec2(q.z,q.y)/.20; float r=length(e-vec2(.12,.02)); vec3 blank=mix(vec3(.97,.96,.93),INK,smoothstep(.80,1.05,length(e))); vec3 on=mix(vec3(1.,.80,.22),vec3(.95,.42,.05),smoothstep(.2,.8,r)); on=mix(on,vec3(.03),smoothstep(.36,.28,length((e-vec2(.12,.02))*vec2(1.7,1.)))); on=mix(on,vec3(1.),smoothstep(.17,.10,length(e-vec2(.28,.30)))); on=mix(on,INK,smoothstep(.86,1.05,length(e))); o=vec4(mix(blank,on*(1.+.3*uGlow),uEyeOn),.9); return; }
 float rim=pow(1.-nv,2.4); ink=mix(uPap*.985,INK,clamp(t+rim*.75,0.,1.)*.96); c*=.62+.55*max(dot(N,normalize(vec3(-.4,.8,.3))),0.)+.10; c=mix(c,vec3(.03,.06,.09),rim*.55); c+=vec3(1.,.72,.35)*uGlow*rim*.5; vec3 k=mix(ink,c,uDCol); float rb=clamp(ln*.62+rim*1.1+(1.-clamp(t,0.,1.))*.34,0.,1.); k=mix(k,mix(vec3(.045,.05,.07),vec3(.90,.94,.98),rb),clamp(uDark*1.7,0.,1.)*(1.-.5*uDCol)); k=mix(k,vec3(.90,.94,1.),uRim*pow(1.-nv,1.6)*.85); k=mix(k,INK,wet*.8); 
 float f=1.-fogA(dist*.35); o=vec4(mix(sky(V),k,f*uDrA),uDrA*exp(-dist/420.)); if(uDrA<.02) discard; }`;
// ── 笔迹：起笔、行笔、飞白、收笔 ──
const VS_RB = HEAD + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; uniform mat4 uVP; out vec4 vQ; out vec3 vW; out float vE; void main(){ vQ=aQ; vE=aP.w; vW=aP.xyz; gl_Position=uVP*vec4(aP.xyz,1.); }`;
const FS_RB = HEAD + SKY + `in vec4 vQ; in vec3 vW; in float vE; out vec4 o; uniform float uRA,uRFog,uRScale; uniform vec3 uRC;
void main(){ float w=max(vQ.z,1e-4),v=vQ.x,U=vQ.y,E=vE; float tot=U+E,pr=U/max(tot,1e-4);
 float a1=vQ.y/uRScale; float nlow=fbm(vec2(a1*.9,v*.8+3.))-.5,nhi=vn(vec2(a1*7.,v*9.))-.5,fib=vn(vec2(a1*30.,v*4.))-.5;
 float s0=U/w+.38*v+.25*nlow,s1=E/w-.25*v+.3*nlow; float lim=1.; if(s0<1.) lim=min(lim,sqrt(max(0.,1.-(1.-s0)*(1.-s0)))); if(s1<.9) lim=min(lim,sqrt(max(0.,1.-(.9-s1)*(.9-s1)/.81)));
 float ed=smoothstep(0.,.035,lim*(.955+.10*nlow+.035*nhi+.02*fib)-abs(v)); 
 float dry=clamp(vQ.w+.42*smoothstep(.50,.98,pr)-.25*smoothstep(.12,0.,pr),0.,.85); float st=vn(vec2(v*13.+nlow*1.5,a1*.35))*.6+vn(vec2(v*34.+5.,a1*.9))*.4; float edgeDry=.22*smoothstep(.35,.95,abs(v)); float k=smoothstep(dry*.95-.10,dry*.95+.08,st+.10-edgeDry*dry*1.6+.12*(1.-dry));
 float pool=.955+.045*smoothstep(.5,.97,abs(v))-.05*fbm(vec2(a1*.8,v*1.1)); float d=length(vW-uEye); float a=ed*k*pool*uRA*mix(1.,1.-fogA(d),uRFog); if(a<.004) discard; o=vec4(uRC*a,a); }`;
// ── 雾团、光点、浪、雨、鸟 ──
const VS_BB = HEAD + `layout(location=5) in vec4 aI; layout(location=6) in vec4 aJ; uniform mat4 uVP; uniform vec3 uCX,uCY; out vec2 vU; out vec4 vJ; out vec3 vW; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vU=p; vJ=aJ; vec3 w=aI.xyz+(uCX*p.x*aJ.x+uCY*p.y)*aI.w; vW=w; gl_Position=uVP*vec4(w,1.); }`;
const FS_BB = HEAD + SKY + `in vec2 vU; in vec4 vJ; in vec3 vW; out vec4 o; uniform float uMode,uA; uniform vec3 uC;
void main(){ float r=length(vU); vec3 wd=vW-uEye; float d=length(wd); if(uMode<.5){ if(r>1.) discard; vec2 nq=vU*1.6+vJ.y*19.+vec2(uTime*.03,0.); float n=vn(nq)*.62+vn(nq*2.6+7.)*.33; float a=smoothstep(1.,.15,r+.55*(n-.5))*vJ.z*uA; a*=smoothstep(26.,90.,d)*(1.-.7*fogA(d)); o=vec4(mix(uPap,uSkyT,.12)*a,a); }
 else if(uMode<1.5){ float pop=vJ.z; float g=exp(-r*r*7.)*.55+smoothstep(.30,.24,r)+.8*smoothstep(.05,.0,abs(r-.52-.06*sin(uTime*4.+vJ.y*9.))); if(pop>0.) g=smoothstep(.10,.0,abs(r-pop))*(1.-pop)*1.6; g*=1.-fogA(d*.6); vec3 c=mix(uC,vec3(1.,.97,.85),smoothstep(.22,.05,r)); float a=clamp(g,0.,1.)*uA; o=vec4(c*a,a*.85); }
 else { float an=atan(vU.y,vU.x); float fl=vn(vec2(an*2.5+uTime*2.,r*3.-uTime*3.))*.5; float core=smoothstep(.34,.30,r); float ha=exp(-pow(max(r-.28,0.)*(3.2-fl*2.),1.2)*1.6)*(1.-core); vec3 c=mix(vec3(1.,.55,.12),vec3(1.,.96,.82),core*(.6+.4*smoothstep(.3,.0,length(vU-vec2(-.08,.1))))); float a=clamp(core+ha*.75,0.,1.)*smoothstep(1.,.8,r)*uA; o=vec4(c*a,a*core); } }`;
const VS_LN = HEAD + `uniform mat4 uVP; uniform vec3 uEye,uCX,uCY,uVel; uniform float uTime,uMode,uBox; out vec2 vU; out float vF; void main(){ int id=gl_InstanceID; float f=float(id); vec3 h=vec3(h11(f+.3),h11(f*1.7+9.),h11(f*2.3+51.)); vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vU=p; vec3 vel=uMode<.5?vec3(-14.,-150.,5.):vec3(sin(f)*4.,-3.-3.*h.x,cos(f*1.3)*4.); vec3 q=h*uBox+vel*uTime; if(uMode>.5) q+=vec3(sin(uTime*1.3+f),cos(uTime*1.7+f*2.),sin(uTime+f*3.))*3.; q=mod(q-uEye+uBox*.5,uBox)-uBox*.5; float d=length(q); vF=smoothstep(uBox*.5,uBox*.32,d)*(uMode<.5?smoothstep(3.,12.,d):smoothstep(12.,24.,d)); vec3 c=uEye+q; vec3 w;
 if(uMode<.5){ vec3 dir=vel*.030-uVel*.012; vec3 s=normalize(cross(dir,q)); w=c+dir*p.y+s*p.x*max(.035,d*.0009); } else { float a=uTime*(1.+h.y*2.)+f; vec3 x=uCX*cos(a)+uCY*sin(a),y=(uCY*cos(a)-uCX*sin(a))*(.35+.5*abs(sin(uTime*2.+f))); w=c+(x*p.x+y*p.y)*(.22+.25*h.z)-uVel*.006*p.y; } gl_Position=uVP*vec4(w,1.); }`;
const FS_LN = HEAD + `in vec2 vU; in float vF; out vec4 o; uniform float uMode,uA; uniform vec3 uC; void main(){ float a=uMode<.5?(1.-abs(vU.x))*(1.-vU.y*vU.y)*.55:smoothstep(1.,.75,length(vU)); a*=vF*uA; o=vec4(uC*a,a*.0); o.a=a; }`;
// ── 鱼与鹤 ──
const VS_FS = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=5) in vec4 aI; layout(location=6) in vec4 aJ; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime,uBird; out vec3 vN,vW,vL; out vec4 vC; out float vR;
void main(){ vec3 p=aP,n=aN; float ph=aJ.w*6.283; if(uBird<.5){ float k=smoothstep(.6,-1.6,p.z); p.x+=k*.42*sin(uTime*9.+ph+p.z*2.2); } else { float k=max(abs(p.x)-.12,0.); float fl=sin(uTime*(4.2+aJ.w)+ph); p.y+=k*k*.32*fl+k*.22*fl; p.z-=k*.10; } vec3 f=normalize(aJ.xyz),x=normalize(cross(vec3(0,1,0),f)+vec3(1e-4,0,0)),y=cross(f,x); vN=x*n.x+y*n.y+f*n.z; vL=aP; vC=aC; vR=aJ.w; vW=aI.xyz+(x*p.x+y*p.y+f*p.z)*aI.w*smoothstep(16.,48.,distance(aI.xyz,uEye)); gl_Position=uVP*vec4(vW,1.); }`;
const FS_FS = HEAD + SKY + `in vec3 vN,vW,vL; in vec4 vC; in float vR; out vec4 o; uniform float uBird,uA; void main(){ vec3 wd=vW-uEye; float d=length(wd); vec3 V=wd/d,N=normalize(vN); float nv=abs(dot(N,V)); vec3 c; if(uBird<.5){ float n=vn(vL.xz*vec2(3.,2.2)+vR*50.); c=mix(vec3(.98,.95,.90),vec3(.86,.16,.07),smoothstep(.42,.50,n+.12*(vR-.5))); c=mix(c,vec3(.98,.70,.22),step(.8,vR)); c=mix(c,INK,step(vL.z,-1.05)*.25+smoothstep(.13,.05,length(vL-vec3(sign(vL.x)*.26,.08,.95)))); } else c=vC.rgb; c=mix(c,INK,pow(1.-nv,2.)*.55); float f=(1.-fogA(d))*uA; o=vec4(mix(sky(V),c,f),f*exp(-d/420.)); }`;
// ── 收拾成一张画 ──
const VS_FULL = HEAD + `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FS_FIN = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uS,uPT; uniform vec2 uRes; uniform float uTime,uInv,uBlur,uVig,uGrain,uLine,uWhite,uFlash,uAsp; uniform vec2 uCtr;
void main(){ vec2 px=1./uRes; float sc=uRes.y/900.; vec4 pt=texture(uPT,uv*vec2(uAsp,1.)*1.6); vec2 u=uv+(pt.xy-.5)*px*3.2*sc; vec3 c; float A;
 if(uBlur>.01){ vec2 d=(u-uCtr); float r=length(d*vec2(uAsp,1.)); d*=uBlur*.055*smoothstep(.12,.75,r); float j=h21(gl_FragCoord.xy)-.5; vec4 s=vec4(0); for(int i=0;i<8;i++) s+=texture(uS,u-d*(float(i)+j)/8.); c=s.rgb/8.; A=s.a/8.; } else { vec4 s=texture(uS,u); c=s.rgb; A=s.a; }
 // 轮廓：深度断开的地方勾一道墨，粗细随纸纹
 float w=(1.1+1.5*pt.z)*sc; float a0=texture(uS,u+vec2(w,0)*px).a,a1=texture(uS,u-vec2(w,0)*px).a,a2=texture(uS,u+vec2(0,w)*px).a,a3=texture(uS,u-vec2(0,w)*px).a; float mx=max(max(a0,a1),max(a2,a3)),mn=min(min(a0,a1),min(a2,a3)); float e=smoothstep(.10,.34,(mx-mn)/(mx+.05))*smoothstep(.02,.22,mx)*uLine*(.45+.75*pt.w); c=mix(c,INK,clamp(e,0.,.92));
 vec3 l4=(texture(uS,u+px*4.*sc).rgb+texture(uS,u-px*4.*sc).rgb+texture(uS,u+vec2(4.,-4.)*px*sc).rgb+texture(uS,u+vec2(-4.,4.)*px*sc).rgb)*.25; c+=(c-l4)*.28; // 墨边略沉
 float lum=dot(c,vec3(.3,.59,.11)); c*=1.+uGrain*((pt.z-.5)*.16+(pt.w-.5)*.10*(1.-lum)); c=mix(c,vec3(1.,.985,.95)*(1.-lum)*1.02+.02,uInv); vec2 q=(uv-.5)*vec2(uAsp/1.6,1.); c*=1.-uVig*smoothstep(.32,.95,length(q))*.55; c=mix(c,vec3(1.,.99,.96),uFlash); c=mix(c,vec3(.955,.935,.885)*(1.+uGrain*(pt.z-.5)*.1),uWhite); o=vec4(c+(h21(gl_FragCoord.xy+uTime)-.5)/255.,1.); }`;
const FS_PT = HEAD + `in vec2 uv; out vec4 o; float tn(vec2 p,float s){ vec2 q=p*s,i=floor(q),f=fract(q); f=f*f*(3.-2.*f);
#define H(a) h21(mod(i+a,s)+s)
 return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1,1)),f.x),f.y); } void main(){ float a=tn(uv,24.)*.5+tn(uv,64.)*.3+tn(uv,160.)*.2,b=tn(uv+.37,24.)*.5+tn(uv+.37,64.)*.3+tn(uv+.37,160.)*.2; float f=0.; for(int k=0;k<3;k++){ vec2 q=k==0?vec2(uv.x*200.,uv.y*18.):k==1?vec2(uv.x*22.,uv.y*170.):vec2(uv.x*340.,uv.y*300.); vec2 i=floor(q),r=fract(q); r=r*r*(3.-2.*r); vec2 S=k==0?vec2(200.,18.):k==1?vec2(22.,170.):vec2(340.,300.); f+=mix(mix(h21(mod(i,S)+float(k)*7.),h21(mod(i+vec2(1,0),S)+float(k)*7.),r.x),mix(h21(mod(i+vec2(0,1),S)+float(k)*7.),h21(mod(i+1.,S)+float(k)*7.),r.x),r.y)/3.; } o=vec4(a,b,f,tn(uv,40.)*.6+tn(uv,130.)*.4); }`;
