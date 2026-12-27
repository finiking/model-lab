const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);} float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s;}
`;
const SKY = `
uniform vec3 uSkyT,uSkyH,uFogC,uSunD,uSunC,uFlash; uniform float uDawn,uTime,uChain;
vec3 sky(vec3 d){ float h=d.y; vec3 c=mix(uSkyH,uSkyT,smoothstep(-.05,.75,h)); float s=clamp(dot(d,uSunD),0.,1.); c+=uSunC*uDawn*(.10*pow(s,4.)+.35*pow(s,32.)+.9*pow(s,400.));
 vec2 q=d.xz/(abs(h)+.35); float n=fbm(q*1.4+uTime*.012); c*=1.+(.55*(n-.5))*smoothstep(-.1,.4,h)*(1.-.4*uDawn); c+=uDawn*vec3(1.,.62,.45)*.10*smoothstep(.5,.85,n)*smoothstep(0.,.4,h);
 vec3 fd=normalize(vec3(-.25,.42,1.)); float fl=max(dot(d,fd),0.); c+=uFlash*(.25+1.1*pow(fl,3.)*(.6+.8*n)); return c; }
`;
const VS_OBJ = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC;
#ifdef SKIN
layout(location=3) in uvec4 aB; layout(location=4) in vec4 aW; uniform mat4 uB[16];
#endif
#ifdef INST
layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; uniform float uTime,uGrow,uDawn; uniform int uKind;
#endif
uniform mat4 uL,uM,uVP; uniform float uShadow; out vec3 vL,vN,vW,vO; out vec4 vC;
void main(){ vec4 p=vec4(aP,1.); vec3 n=aN; vC=aC; vO=aP;
#ifdef SKIN
 mat4 m=uB[aB.x]*aW.x+uB[aB.y]*aW.y+uB[aB.z]*aW.z+uB[aB.w]*aW.w; p=m*p; n=mat3(m)*n;
#endif
#ifdef INST
 if(uKind==0){ float a=iA.w,c=cos(a),s=sin(a); float h=iB.x*(.75+.5*uDawn); vec3 q=vec3(aP.x*(.8+.4*uDawn),aP.y*h,0.); float w=sin(uTime*1.6+iA.x*.9+iA.z*.7)*.05+sin(uTime*3.7+iA.x*3.)*.02; q.z=(iB.y+w)*aP.y*aP.y*h*1.6; p=vec4(iA.x+q.x*c+q.z*s,q.y*(1.-.25*aP.y*iB.y),iA.z-q.x*s+q.z*c,1.); n=normalize(vec3(s*.5,.85,c*.5)); vC.rgb=mix(mix(vec3(.055,.085,.05),vec3(.10,.13,.07),iB.z),mix(vec3(.13,.27,.05),vec3(.36,.42,.09),iB.z),uDawn)*(.35+.9*aP.y); }
 else { float g=smoothstep(iB.w*.75,iB.w*.75+.25,uGrow); float a=iA.w,c=cos(a),s=sin(a); mat3 r=mat3(c,0,-s,0,1,0,s,0,c); float b=iB.y; r=r*mat3(1,0,0,0,cos(b),sin(b),0,-sin(b),cos(b)); float op=mix(.35,1.,smoothstep(.4,1.,g)); vec3 q=vec3(aP.x*op,aP.y+(1.-op)*length(aP.xz)*.8,aP.z*op); p=vec4(iA.xyz+r*q*iB.x*g,1.); p.xyz+=vec3(sin(uTime*1.1+iA.y*2.),0,cos(uTime*.9+iA.x*2.))*.012*g; n=r*aN; vC.rgb=uKind==1?mix(vec3(1.,.60,.68),vec3(1.,.93,.93),iB.z)*1.25*mix(vec3(1.,.55,.6),vec3(1),smoothstep(.0,.35,length(aP.xz))):mix(vec3(1.,.92,.75),vec3(.72,.75,1.),step(.6,iB.z)); if(g<.01)p=vec4(0,-99,0,1);}
#endif
 p=uM*p; vN=mat3(uM)*n; vL=p.xyz; p=uL*p; vW=p.xyz; gl_Position=uVP*p; if(uShadow>.5) gl_Position.z=max(gl_Position.z,-gl_Position.w*.999); }`;
const FS_SH = HEAD + `void main(){}`;
const FS_OBJ = HEAD + NOISE + SKY + `
in vec3 vL,vN,vW,vO; in vec4 vC; out vec4 o;
uniform vec3 uEye,uEyeL,uLampP,uLampC,uOrbP0,uOrbP1,uOrbC,uAmbT,uAmbB; uniform vec2 uOrbI; uniform float uFog,uSig,uWet,uRain,uLampI,uMain,uRefPass,uSpecK; uniform vec4 uClip; uniform mat4 uSh; uniform sampler2DShadow uShT; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec3 uCapA,uCapB; uniform float uCapR,uEmit,uShTx; uniform mat4 uL;
const vec2 PD[12]=vec2[12](vec2(-.33,-.41),vec2(-.84,-.07),vec2(-.70,.46),vec2(-.20,.62),vec2(.96,-.19),vec2(.47,-.48),vec2(.52,.77),vec2(.19,-.89),vec2(.51,.06),vec2(.90,.41),vec2(-.32,-.93),vec2(.02,.12));
float shadow(vec3 p,vec3 n){ vec4 q=uSh*vec4(p+n*.02,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))||c.z>1.) return 1.; float a=h21(gl_FragCoord.xy)*6.283; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); float s=0.; for(int i=0;i<4;i++) s+=textureLod(uShT,vec3(c.xy+r*PD[int[4](4,2,10,6)[i]]*uShTx,c.z-.0006),0.); if(s<.01||s>3.99||uRefPass>.5) return s*.25; for(int i=0;i<12;i++) if(i!=4&&i!=2&&i!=10&&i!=6) s+=textureLod(uShT,vec3(c.xy+r*PD[i]*uShTx,c.z-.0006),0.); return s/12.; }
float capOcc(vec3 ro,vec3 lp){ vec3 rd=lp-ro; float tl=length(rd); rd/=tl; vec3 ba=uCapB-uCapA,oa=ro-uCapA; float oad=dot(oa,rd),dba=dot(rd,ba),baba=dot(ba,ba),oaba=dot(oa,ba); vec2 th=vec2(-oad*baba+dba*oaba,oaba-oad*dba)/(baba-dba*dba+1e-5); th.x=clamp(th.x,.02,tl); th.y=clamp(th.y,0.,1.); vec3 pt=uCapA+ba*th.y; th.x=clamp(dot(pt-ro,rd),.02,tl); vec3 pr=ro+rd*th.x; float d=length(pt-pr)-uCapR*(1.-.45*th.y); return smoothstep(-.03,.10+th.x*.03,d); }
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
vec3 vor(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; vec2 id=vec2(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+h22(i+g)*.72+.14-f; float d=dot(r,r); if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;} return vec3(sqrt(b)-sqrt(a),h21(id),sqrt(a)); }
vec2 ripple(vec2 p){ vec2 s=vec2(0); for(int k=0;k<2;k++){ vec2 q=p*(k==0?2.6:3.9)+float(k)*7.7,i=floor(q),f=fract(q); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=i+g; float tt=uTime*1.15+h21(c)*9.; float n=floor(tt),t=fract(tt); vec2 r=g+h22(c+n*3.1)*.8+.1-f; float d=length(r); float w=d-t*.95; s+=(r/(d+.001))*sin(w*34.)*exp(-w*w*260.)*(1.-t)*(1.-t);} } return s; }
void main(){
 if(uRefPass>.5&&dot(uClip,vec4(vW,1.))<0.) discard; { vec3 wd=vW-uEye; float f=1.-exp(-pow(length(wd)/uSig*uFog,1.25)); if(f>.993){ o=vec4(min(mix(uFogC,sky(normalize(wd)),.45),vec3(60.)),0.); return; } }
 float M=floor(vC.a+.5); vec3 N=normalize(vN),V=normalize(uEyeL-vL); vec3 al=vC.rgb; float rough=.75,F0=.03,wrap=0.,wet=uWet; vec3 emi=vec3(0); float refl=0.; vec2 rip=vec2(0); float ao=1.; if(dot(N,V)<0.&&M!=3.) N=-N;
 float px=length(fwidth(vL)); if(M==16.){ M=2.; vec2 q=vO.xy; float w=.0011,k=0.; k=max(k,1.-smoothstep(0.,w,abs(length(q-vec2(.039,.010))-.036))*1.); k*=step(.008,q.y)*step(q.y,.058); float l1=q.y-(.0665+.05*q.x-9.*q.x*q.x),l2=q.y-(.050+.38*q.x-3.*q.x*q.x); k=max(k,(1.-smoothstep(0.,w,abs(l1)))*step(abs(q.x+.006),.026)); k=max(k,(1.-smoothstep(0.,w,abs(l2)))*step(abs(q.x),.026)); al*=mix(vec3(1),vec3(.74,.50,.46),k*smoothstep(-.002,.004,vO.z)*.8); al*=.9+.12*vn(q*420.); }
 if(M==3.){ vec2 p=vL.xz; float r=length(p); float fine=1.-smoothstep(.02,.10,px); float big=fbm(p*.55+3.); float path=smoothstep(4.6,3.0,r+big*1.6); 
  vec3 v=vor(p*3.1); float st=smoothstep(.03,.17,v.x); vec3 cob=mix(vec3(.17,.165,.16),vec3(.33,.32,.30),v.y)*(.75+.5*fbm(p*9.)); vec3 soil=mix(vec3(.085,.075,.05),vec3(.10,.13,.06),fbm(p*2.2)); soil=mix(soil,soil*vec3(1.3,1.7,.8)+vec3(.02,.05,.0),uDawn); 
  vec3 joint=mix(vec3(.05,.06,.04),vec3(.10,.16,.05),uDawn*.8); al=mix(soil*(.7+.6*vn(p*23.)),mix(joint,cob,st),path);
  if(fine>.01){ vec2 e=vec2(.02,0); float a=smoothstep(.0,.25,v.x); float bx=smoothstep(.0,.25,vor((p+e.xy)*3.1).x)-a,by=smoothstep(.0,.25,vor((p+e.yx)*3.1).x)-a; vec2 nn=vec2(vn(p*11.)-.5,vn(p*11.+40.)-.5)*.35; N=normalize(vec3(-(bx*path*.8+nn.x*.5)*fine,1.,-(by*path*.8+nn.y*.5)*fine)); }
  float pud=smoothstep(.50,.58,fbm(p*.42+vec2(9.1,2.7))+.16*smoothstep(3.2,.9,abs(r-1.7))-.03); pud*=uWet; ao=mix(1.,mix(.45,1.,st),path*(1.-pud));
  if(uRain>.01&&fine>.01){ rip=ripple(p)*uRain*fine; } vec3 pn=normalize(vec3(rip.x*.22,1.,rip.y*.22)); N=normalize(mix(N,pn,pud)); al*=mix(1.,.55,uWet*.8); al=mix(al,al*.35,pud); rough=mix(mix(.85,.38,uWet),.05,pud); F0=mix(.03,.045,pud); refl=mix(.25*uWet,1.,pud); 
  ao*=1.-.55*exp(-pow(length(vL.xz-uCapA.xz)/.26,2.)); ao*=1.-.6*exp(-pow(max(r-.40,0.)/.16,2.)); }
 else if(M==1.){ rough=mix(.42,.2,wet); F0=.05; wrap=.25; if(px<.004) N=normalize(N+(vec3(vn(vO.xy*46.),vn(vO.yz*46.),vn(vO.zx*46.))-.5)*.14); al*=.92+.16*vn(vO.xy*9.+vO.z*5.); }
 else if(M==2.){ rough=.5; F0=.028; wrap=mix(.55,.46,uDawn); ao=mix(1.75,1.1,uDawn); al*=mix(1.,.90,uDawn); }
 else if(M==5.){ rough=.38; F0=.05; al*=.8+.5*vn(vec2(vO.x*170.,vO.y*7.)); }
 else if(M==6.){ rough=.08; F0=.06; } else if(M==15.){ emi=vec3(.9,.95,1.)*(.55+uDawn*.9)*(uAmbT*2.5+.1); al=vec3(0); }
 else if(M==7.){ rough=mix(.8,.45,wet); float g=vn(vec2(dot(vO,vec3(23.,3.,23.)),dot(vO,vec3(2.,34.,2.)))); al*=.72+.5*g; al*=mix(1.,.6,wet*.7); }
 else if(M==8.){ rough=mix(.85,.35,wet); al*=.45+.95*fbm(vO.xz*7.+vO.y*5.)*(.7+.6*vn(vO.xz*60.+vO.yy*40.)); al*=mix(1.,.6,wet*.7); al=mix(al,vec3(.10,.15,.06),.5*smoothstep(.55,.7,fbm(vO.xz*3.+vO.yy*2.))*max(N.y,0.)); }
 else if(M==9.){ rough=.32; F0=.45; }
 else if(M==10.){ rough=mix(.8,.25,wet); al*=mix(1.,.65,wet*.6); }
 else if(M==4.){ emi=vec3(1.,.55,.20)*uLampI*6.*uEmit; al*=.4; rough=.15; }
 else if(M==11.){ float k=.55+.45*vn(vO.xy*4.); emi=vec3(1.,.50,.17)*(.03+uLampI*1.7*k); al=vec3(.05); rough=.1; F0=.06; }
 else if(M==0.){ al*=.78+.4*fbm(vO.xy*3.+vO.z*2.); al*=mix(1.,.72,wet*.6); }
 else if(M==12.){ rough=.6; wrap=.5; } else if(M==13.){ rough=.7; wrap=.6; emi=al*.16*uDawn; }
 else if(M==14.){ float f=dot(N,V); emi=uOrbC*uEmit*(1.3+3.2*pow(max(f,0.),1.5)); al=vec3(0); }
 // 光照（都在本层坐标里算，每一层完全一样）
 float sh=shadow(vL,N); float a=rough*rough; vec3 c=vec3(0),spec=vec3(0); float nv=clamp(dot(N,V),.001,1.);
 #define LIT(L,I) { vec3 l=L; float nl=dot(N,l); vec3 h=normalize(l+V); float w=max((nl+wrap)/(1.+wrap),0.); vec3 tint=M==2.?mix(vec3(1.,.42,.28),vec3(1),smoothstep(0.,.45,w)):vec3(1); c+=(I)*w*tint; float n1=max(nl,0.); spec+=(I)*n1*min(D(max(dot(N,h),0.),max(a,.012)),40.)*(F0+(1.-F0)*pow(clamp(1.-dot(V,h),0.,1.),5.))/(4.*mix(nv,1.,.5)*mix(n1,1.,.5))*uSpecK; }
 LIT(uSunD,uSunC*sh)
 vec3 lv=uLampP-vL; float ld=length(lv); if(uLampI>.001){ float oc=M==3.||M==8.||M==7.||M==0.?capOcc(vL,uLampP):1.; LIT(lv/ld,uLampC*uLampI*oc/(1.+ld*ld*.32)) }
 if(uOrbI.x>.001){ vec3 q=uOrbP0-vL; float d=length(q); LIT(q/d,uOrbC*uOrbI.x/(.02+d*d*2.2)) }
 if(uOrbI.y>.001){ vec3 q=uOrbP1-vL; float d=length(q); float oc=M==3.||M==8.||M==7.||M==0.?capOcc(vL,uOrbP1):1.; LIT(q/d,uOrbC*uOrbI.y*oc/(1.+d*d*.10)) }
 LIT(normalize(vec3(-.25,.42,1.)),uFlash*1.6)
 vec3 am=mix(uAmbB,uAmbT,N.y*.5+.5); am*=mix(1.,.55+.45*sh,.7); c+=am*ao; 
 float fr=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rough*.75); vec3 R=reflect(-V,N); vec3 env=sky(normalize(vec3(R.x,abs(R.y)*.9+.05,R.z)))*(M==3.?1.:mix(.35,1.,smoothstep(-.4,.5,R.y)));
 if(M==3.&&uMain>.5&&uRefPass<.5){ vec2 uv=gl_FragCoord.xy/uRes+vec2(N.x,-N.z)*vec2(.10,.16)*smoothstep(0.,1.,refl); vec3 rf=vec3(0); float bl=mix(.012,.0,smoothstep(.3,1.,refl)); for(int i=0;i<4;i++) rf+=texture(uRefl,clamp(uv+PD[i*2]*bl*vec2(.6,2.2),.002,.998)).rgb; env=rf*.25; fr=mix(fr,.035+.965*pow(1.-nv,4.),refl)*mix(.5,1.,refl); }
 if(M==1.||M==2.) env*=.38*smoothstep(-.9,.6,N.y)+.04; vec3 col=al*c+spec+env*fr*ao+emi; 
 if(M==1.||M==2.||M==5.){ float rim=pow(1.-nv,4.5); col+=rim*mix(vec3(.35),al*1.3,.75)*(uFlash*1.2*max(dot(-V,normalize(vec3(-.25,.42,1.)))*.5+.5,0.)+uAmbT*.35+uSunC*uDawn*.25*max(dot(-V,uSunD)*.5+.5,0.))*(M==5.?.4:1.); }
 vec3 wd=vW-uEye; float dist=length(wd)/uSig; float f=1.-exp(-pow(dist*uFog,1.25)); vec3 dir=normalize(wd); vec3 fc=mix(uFogC,sky(dir),.45); col=mix(col,fc,f); if(any(isnan(col))) col=vec3(0); o=vec4(min(col,vec3(60.)),1.-f); }`;
const VS_FULL = HEAD + `out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,.99999,1.); }`;
const FS_SKY = HEAD + NOISE + SKY + `in vec2 uv; out vec4 o; uniform vec3 uX,uY,uZ; void main(){ vec2 p=uv*2.-1.; vec3 d=normalize(uX*p.x+uY*p.y+uZ); o=vec4(sky(d),0.); }`;
const VS_DOME = HEAD + `layout(location=0) in vec3 aP; uniform mat4 uL,uVP; out vec3 vL,vW; void main(){ vL=aP*10.05; vec4 w=uL*vec4(vL,1.); vW=w.xyz; gl_Position=uVP*w; }`;
const FS_DOME = HEAD + NOISE + SKY + `in vec3 vL,vW; out vec4 o; uniform vec3 uEye,uEyeL,uLampP,uHit,uOrbP1,uOrbC; uniform vec2 uOrbI; uniform float uLampI,uFog,uSig,uK,uHitA,uRain,uIn; 
void main(){ vec3 n=vL/10.05,V=normalize(uEyeL-vL); float nv=clamp(abs(dot(n,V)),0.,1.); float fr=pow(1.-nv,3.2); vec3 R=reflect(-V,dot(n,V)>0.?n:-n); vec3 c=sky(R)*fr*.75+vec3(.55,.75,.85)*fr*.10;
 vec3 L=normalize(uSunD*vec3(1,1,-1)); c+=(uSunC+uSkyH*3.)*pow(max(dot(R,normalize(vec3(-.5,.7,-.35))),0.),700.)*.9*(1.-uIn); c+=uFlash*pow(max(dot(R,normalize(vec3(.3,.6,-.8))),0.),30.)*.6;
 float a=atan(vL.x,vL.z); float st=0.; if(uRain>.01){ for(int k=0;k<2;k++){ float w=k==0?70.:113.; float id=floor(a*w/6.283); float x=fract(a*w/6.283)-.5; float sp=.12+.2*h11(id+float(k)*50.); float y=vL.y/10.+uTime*sp*.25+h11(id*1.7)*7.; float s=smoothstep(.16,.0,abs(x+.2*sin(y*22.+id)))*smoothstep(.72,1.,fract(y*2.3)); st+=s*step(.45,h11(id*3.1)); } c+=(uSkyH*2.2+uFlash*.5)*st*uRain*.22*(1.-n.y*.7); }
 if(uHitA>.001){ float d=acos(clamp(dot(n,uHit),-1.,1.)); float w=sin(d*60.-uTime*7.)*exp(-d*7.)*smoothstep(.02,.1,d); c+=vec3(.75,.92,1.)*(max(w,0.)*.55+.5*exp(-pow((d-.13)*30.,2.)))*uHitA*(.12+.5*fr+uSkyH); }
 float dist=length(vW-uEye)/uSig; float f=exp(-pow(dist*uFog,1.25)); if(any(isnan(c))) c=vec3(0); o=vec4(min(c,vec3(30.))*f*uK,clamp(fr*.35,0.,1.)*f*uK); }`;
const VS_RAIN = HEAD + `layout(location=0) in vec4 iA; uniform mat4 uL,uVP; uniform vec3 uEye,uHandP; uniform float uTime,uRain,uSig,uScale,uPx,uHandR; uniform int uMode; out vec2 q; out float vA; out vec3 vW; flat out int vM;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); q=c*2.-1.; float r=sqrt(iA.x)*9.7,a=iA.y*6.2832; vec3 p=vec3(cos(a)*r,0,sin(a)*r); float top=sqrt(100.-r*r)*.985; vM=uMode; vA=step(iA.w,uRain);
 if(uMode==0){ float v=9.+3.*iA.z; float y=top-mod(uTime*v+iA.w*37.,top+.6); p.y=y; float len=.30; float w=.0045;
  if(uHandR>.0&&length(p.xz-uHandP.xz)<uHandR*(.85+.3*iA.z)&&y<uHandP.y) vA=0.;
  if(y<.0){ float k=-y/.6; p.y=0.; len=.05*(1.-k); w=.028*k+.006; vA*=(1.-k)*1.1; vM=2; }
  vec3 P=(uL*vec4(p,1.)).xyz,U=normalize((uL*vec4(0,1,0,0)).xyz+vec3(.05,0,.02)); vec3 vd=P-uEye; float ds=length(vd); vec3 X=normalize(cross(U,vd)); float mw=ds*uPx*.75; float W=max(w*uScale,mw); vA*=(w*uScale)/W; float cam=smoothstep(.5,2.6,ds/uSig); vA*=cam; vW=P+X*q.x*W+U*c.y*len*uScale; }
 else { float t=uTime*.09+iA.w*13.; float y=top*(1.-fract(t)); p.y=y; p.xz+=vec2(sin(t*31.+iA.z*20.),cos(t*27.+iA.x*30.))*.35; vec3 P=(uL*vec4(p,1.)).xyz; float a1=t*60.+iA.z*30.,b1=t*43.; vec3 X=vec3(cos(a1),sin(a1)*.6,sin(a1)),Y=vec3(-sin(b1)*.6,cos(b1),cos(a1)*.5); vW=P+(normalize(X)*q.x+normalize(Y)*q.y*.75)*.032*uScale; float ds=length(P-uEye); vA*=smoothstep(.2,.7,ds/uSig)*clamp(.032*uScale/(ds*uPx*.8),0.,1.); }
 gl_Position=uVP*vec4(vW,1.); if(vA<.004) gl_Position=vec4(2,2,2,1); }`;
const FS_RAIN = HEAD + NOISE + SKY + `in vec2 q; in float vA; in vec3 vW; flat in int vM; out vec4 o; uniform vec3 uEye,uAmbT,uLampW,uLampC; uniform float uFog,uSig,uLampI,uScale; void main(){ float a; vec3 c; float d=length(vW-uEye)/uSig,f=exp(-pow(d*uFog,1.25)); if(vM==1){ float r=dot(q*vec2(1.,1.+.5*q.y),q); if(r>1.) discard; c=vec3(1.,.72,.74)*(uAmbT*1.4+uSunC*.5); o=vec4(c*vA*f,vA*f); return; } a=(1.-q.x*q.x)*(vM==2?(1.-q.y*q.y)*1.2:smoothstep(-1.,.6,q.y)); vec3 ld=(uLampW-vW)/uScale; c=uSkyH*1.7+uFlash*1.6+uLampC*uLampI*.9/(1.+dot(ld,ld)*.8); a*=vA*f; o=vec4(c*a*.75,a*.12); }`;
const VS_GLOW = HEAD + `uniform vec4 uG; uniform mat4 uVP; uniform vec3 uCX,uCY; out vec2 q; out vec3 vW; void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vW=uG.xyz+(uCX*q.x+uCY*q.y)*uG.w; gl_Position=uVP*vec4(vW,1.); }`;
const FS_GLOW = HEAD + `in vec2 q; in vec3 vW; out vec4 o; uniform vec3 uCol,uEye; uniform float uFog,uSig; void main(){ float r=length(q); if(r>1.) discard; float g=pow(1.-r,2.6)*.55+exp(-r*r*38.)*.6; float f=exp(-pow(length(vW-uEye)/uSig*uFog*.6,1.25)); o=vec4(uCol*g*f,0.); }`;
// 后期
const FS_AO = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uD; uniform vec2 uPj,uNF; float lz(vec2 u){ float z=textureLod(uD,u+.25/vec2(textureSize(uD,0)),0.).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); } vec3 pos(vec2 u){ float z=lz(u); return vec3((u*2.-1.)*uPj*z,z); }
void main(){ vec3 p=pos(uv); if(p.z>uNF.y*.8){o=vec4(1);return;} vec2 t=2./vec2(textureSize(uD,0)); vec3 r=pos(uv+vec2(t.x,0)),l=pos(uv-vec2(t.x,0)),u=pos(uv+vec2(0,t.y)),d=pos(uv-vec2(0,t.y)); vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(u.z-p.z)<abs(d.z-p.z)?u-p:p-d; vec3 n=normalize(cross(dy,dx)); if(n.z>0.)n=-n; float a=h21(gl_FragCoord.xy)*6.283,s=0.; 
 for(int i=0;i<14;i++){ float k=(float(i)+.5)/14.; float an=a+float(i)*2.4; vec2 q=uv+vec2(cos(an),sin(an))*k*k*vec2(uPj.y/uPj.x,1.)*.085; vec3 v=pos(q)-p; float R=p.z*.11; float d2=dot(v,v); s+=max(dot(v,n)-.006*p.z,0.)/(d2+.00012*p.z*p.z)*max(1.-d2/(R*R),0.)*p.z*.045; } o=vec4(clamp(1.-s*.85,0.,1.)); }`;
const FS_COMP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uS,uA,uD; uniform vec2 uNF; uniform float uFoc,uAp,uAoK; float lz(float z){ z=z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
void main(){ vec4 c=texture(uS,uv); if(any(isnan(c))||any(isinf(c))) c=vec4(0.,0.,0.,1.); vec2 t=1.5/vec2(textureSize(uA,0)); float a=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) a+=texture(uA,uv+vec2(x,y)*t).r; a/=9.; a=mix(1.,a,clamp(c.a,0.,1.)*uAoK); vec3 k=mix(vec3(a),vec3(1.)-(1.-a)*vec3(.86,.95,1.),.5); float z=lz(texture(uD,uv).r); float coc=clamp(uAp*(1.-uFoc/z),-1.,1.); o=vec4(c.rgb*k,coc*.5+.5); }`;
const FS_DOF = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec2 uTx; uniform float uMax; void main(){ vec4 c=texture(uS,uv); float cc=c.a*2.-1.; vec3 s=c.rgb; float w=1.,m=0.; float a=h21(gl_FragCoord.xy)*.8; for(int i=0;i<44;i++){ float r=sqrt((float(i)+.6)/44.),t=float(i)*2.39996+a; vec2 q=vec2(cos(t),sin(t))*r*uMax; vec4 d=texture(uS,uv+q*uTx); float dc=d.a*2.-1.; float k=dc<0.?-dc:min(dc,max(abs(cc),.0)+.12*step(0.,cc)); k=smoothstep(r-.12,r+.06,k); vec3 x=min(d.rgb,vec3(14.)); s+=x*k; w+=k; m+=k*step(dc,0.)*-dc; } o=vec4(s/w,clamp(max(abs(cc),m/18.)*2.4,0.,1.)); }`;
const FS_DOWN = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec2 uTx; uniform float uFirst; void main(){ vec3 s=vec3(0); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 c=texture(uS,uv+vec2(x,y)*uTx).rgb; float k=(2.-abs(float(x)))*(2.-abs(float(y))); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,2.2,l)*.9+.02; k/=1.+l*.12; } s+=c*k; w+=k; } o=vec4(s/w,1.); }`;
const FS_UP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec2 uTx; uniform float uW; void main(){ vec3 s=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) s+=texture(uS,uv+vec2(x,y)*uTx).rgb*(2.-abs(float(x)))*(2.-abs(float(y))); o=vec4(s/16.*uW,1.); }`;
const FS_FIN = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uS,uB,uF; uniform float uBloom,uExpo,uT,uFade,uVig,uAsp,uWarm,uWhite; vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 d=uv-.5; vec3 f=texture(uS,uv).rgb; vec4 g=texture(uF,uv); f=mix(f,g.rgb,g.a); vec3 c=f+texture(uB,uv).rgb*uBloom; c*=uExpo; float v=length(d*vec2(uAsp/1.5,1.)); c*=1.-uVig*smoothstep(.25,.95,v); c=mix(c,vec3(1.),uWhite*0.)+uWhite*vec3(1.,.95,.86); c=aces(c*.92); float l=dot(c,vec3(.3,.59,.11)); c=mix(c,mix(c*vec3(.95,1.,1.06),c*vec3(1.05,1.,.93),smoothstep(.0,.8,l)),mix(.7,1.,uWarm)); c=mix(vec3(l),c,1.10); c=pow(max(c,0.),vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uT)*97.)-.5)*.028; o=vec4(c*uFade,1.); }`;
