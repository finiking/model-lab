// ───────────────────────── 形体：每一颗粒子在每一幕里的位置 ─────────────────────────
const SDF_LIB = `
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float cap(vec3 p,vec3 a,vec3 b,float ra,float rb){ vec3 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-mix(ra,rb,h); }
`;
const SDF_SAMPLE = `
vec3 grad(vec3 p){ vec2 e=vec2(.004,-.004); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)+1e-9); }
void surf(vec3 bc,vec3 bh,float sh,out vec3 p,out vec3 n){ for(int i=0;i<90*uN;i++){ p=bc+(rnd3()*2.-1.)*bh; if(abs(map(p))<sh) break; } for(int i=0;i<4*uN;i++){ n=grad(p); p-=n*map(p)*.9; } n=grad(p); }
`;
const PERSON = `
float person(vec3 p,float ch,vec3 hl,vec3 hr,float coat,float flt){
  float hd=mix(1.02,1.46,ch), hy=1.-.068*hd, sy=mix(.822,.750,ch), w=mix(.90,.82,ch);
  float d=ell(p-vec3(0,hy,-.004),vec3(.047,.066,.056)*hd);
  d=smin(d,ell(p-vec3(0,hy+.010,.008),vec3(.052,.060,.056)*hd),.012);
  d=smin(d,ell(p-vec3(0,hy-.030*hd,-.030*hd),vec3(.030,.034,.030)*hd),.02);
  d=smin(d,cap(p,vec3(0,sy-.01,.008),vec3(0,hy-.03,0),.030,.026),.03);
  d=smin(d,cap(p,vec3(-.080*w,sy-.028,.004),vec3(.080*w,sy-.028,.004),.034,.034),.045);
  d=smin(d,ell(p-vec3(0,mix(.705,.655,ch),0),vec3(.094*w,.125,.060)),.05);
  d=smin(d,ell(p-vec3(0,mix(.60,.57,ch),0),vec3(.074,.09,.052)),.05);
  d=smin(d,ell(p-vec3(0,.515,.006),vec3(.086,.070,.064)),.05);
  for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec3 h=i==0?hl:hr; vec3 S=vec3(s*.112*w,sy-.035,.004); vec3 m=(S+h)*.5; float L=distance(S,h); m+=vec3(s*.012,0,.02)+vec3(s*.05,0,.05)*max(0.,.36-L)*2.;
    float a=cap(p,S,m,.031,.024); a=smin(a,cap(p,m,h,.024,.016),.012); a=smin(a,ell(p-h-vec3(0,-.018,-.004),vec3(.013,.030,.018)),.012); d=smin(d,a,.022);
    vec3 H=vec3(s*.044,.49,.004),K=vec3(s*.047,.27,-.008),A=vec3(s*.045,.045,.010); if(flt>.5){ K+=vec3(0,0,-.012*(s+1.)); A+=vec3(0,.0,.03*(s+1.)); }
    float l=cap(p,H,K,.050,.034); l=smin(l,cap(p,K,A,.034,.020),.02); l=smin(l,cap(p,A+vec3(0,-.02,.005),flt>.5?A+vec3(s*.006,-.075,-.035):A+vec3(s*.008,-.028,-.062),.020,.014),.015); d=smin(d,l,.025); }
  if(coat>0.){ vec3 q=p; q.z*=1.35; float rb=mix(.100,.124,smoothstep(.5,.34,coat)); float c=cap(q,vec3(0,.70,0),vec3(0,coat+.02,.0),.086*w,rb*mix(1.,.95,ch))*.8; c=max(c,coat-p.y); d=smin(d,c,.02); }
  return d; }
vec3 wear(vec3 q,float ch,float hem,vec3 top,vec3 hair,vec3 leg){ float hd=mix(1.02,1.46,ch),hy=1.-.068*hd; vec3 c=top; if(q.y<hem) c=leg; if(q.y<.055) c=leg*.6; if(q.y>mix(.835,.765,ch)) c=vec3(1.,.62,.44)*.5; if(q.y>hy-.035*hd&&q.z>-.030*hd||q.y>hy+.022*hd) c=hair; if(abs(q.x)>.10&&q.y<.50&&q.y>.40&&ch<.5) c=vec3(1.,.62,.44)*.5; return c; }
`;
// 草坡 + 夜空，给「人」那几幕共用
const LAND_SKY = `
void grass(out vec3 p,out vec3 c,out float s){ float r=.05+7.5*pow(rnd(),.62),a=TAU*rnd(); vec2 q=vec2(cos(a),sin(a))*r; float hill=(noise(vec3(q*.45,3.))*.5+noise(vec3(q*1.1,9.))*.12)*smoothstep(.6,4.,r)-.012*r*r*.35; float t=rnd(); float hh=.05+.09*rnd()*rnd(); vec2 b=(rnd3().xy-.5)*.07;
  p=vec3(q.x+b.x*t*t,-.905+hill+t*hh,q.y+b.y*t*t); c=mix(vec3(.010,.028,.040),vec3(.06,.15,.17),t*t)*(.5+rnd()); if(rnd()<.012) c=vec3(.9,.75,.35)*.6; s=.0045; }
void sky(out vec3 p,out vec3 c,out float s){ vec3 d; float b=0.; float k=rnd();
  vec3 mc=normalize(vec3(-.10,.30,-1.)),mt=normalize(vec3(.62,.80,.22)); vec3 ax=normalize(cross(mc,mt)); vec3 u=mc,v=normalize(cross(ax,u));
  if(k<.80){ for(int i=0;i<12*uN;i++){ float a=(rnd()-.5)*3.6; float w=g2().x*(rnd()<.6?.075:.19); d=normalize(u*cos(a)+v*sin(a)+ax*w); float f=fbm(d*5.)+.5*fbm(d*13.); float core=exp(-pow(distance(d,mc)*1.5,2.)); if(d.y>.035&&rnd()<clamp(.10+f*2.1+core*.30-exp(-w*w*700.)*smoothstep(-.2,.2,noise(d*6.+2.))*.75,0.,1.)) break; }
    float co=exp(-pow(distance(d,mc)*1.3,2.)); c=mix(vec3(.30,.38,.66),vec3(1.,.72,.46),co*.9)*(.10+.26*co); if(rnd()<.02) c=vec3(1.,.30,.42)*.7; c*=smoothstep(.03,.22,d.y); }
  else { d=dirU(); d.y=abs(d.y)+.03; d.z=-abs(d.z)*.9+.1*rnd(); d=normalize(d); float m=pow(rnd(),22.); c=mix(vec3(.55,.7,1.),vec3(1.,.8,.6),rnd())*(.05+2.2*m); b=m; }
  p=d*18.; s=.017+.030*b; }
`;

const SHAPES = {
  dust: { a: 9, g: `p=dirU()*(.6+7.*pow(rnd(),.55)); s=.005+.006*rnd(); c=mix(vec3(.35,.5,.9),vec3(1.,.75,.5),rnd()*rnd())*(.0035+2.6*pow(rnd(),110.)); d=0.;` },
  sing: { a: 0, g: `p=g3()*.010; c=mix(vec3(1.,.82,.62),vec3(.75,.85,1.),rnd())*.40; s=.005; d=0.;` },
  web: { a: 0, g: `
    vec3 q=(rnd3()-.5)*vec3(15.,10.,3.4); float f=.50;
    #define PHI(x) (noised((x)*f).yzw*.80+noised((x)*f*2.2+9.1).yzw*.30+noised((x)*f*4.7+3.7).yzw*.085)
    float A=1.15; vec3 u0=PHI(q); p=q-A*u0; float E=.03; vec3 ux=(PHI(q+vec3(E,0,0))-u0)/E,uy=(PHI(q+vec3(0,E,0))-u0)/E,uz=(PHI(q+vec3(0,0,E))-u0)/E;
    mat3 J=mat3(vec3(1,0,0)-A*ux,vec3(0,1,0)-A*uy,vec3(0,0,1)-A*uz); float den=1./(abs(determinant(J))+.03); float k=clamp(log(1.+den)/3.2,0.,1.);
    c=mix(vec3(.05,.06,.22),vec3(.30,.22,.75),smoothstep(.1,.45,k)); c=mix(c,vec3(1.,.55,.35),smoothstep(.45,.75,k)); c=mix(c,vec3(1.,.93,.8)*1.5,smoothstep(.75,1.,k)); c*=.045+.55*k*k*k; s=.0065; d=0.;` },
  cloud: { a: 0, g: `
    vec3 q=g3()*vec3(1.35,.85,1.1); vec3 w=noised(q*.8+4.).yzw*.62+noised(q*1.9).yzw*.30+noised(q*4.6).yzw*.085; p=q-w; float r=length(p); float f=fbm(q*1.2+7.);
    c=mix(vec3(.42,.16,.36),vec3(.10,.24,.55),smoothstep(-.25,.3,f)); c=mix(c,vec3(1.,.52,.28),exp(-r*r*2.2)*.8); c*=(.022+.05*exp(-r*r))*(1.+.8*f); s=.0065; d=0.;` },
  star: { a: 2, g: `
    if(g<.80){ n=dirU(); p=n*(1.-.03*rnd()*rnd()); c=vec3(1.,.34,.065)*.21; s=.0052; }
    else if(g<.93){ uint li=uint(rnd()*46.); vec3 b=normalize(vec3(h1(li,31u),h1(li,32u),h1(li,33u))-.5); vec3 t=normalize(cross(b,vec3(h1(li,34u),h1(li,35u),h1(li,36u))-.5)); float a=.07+.24*pow(h1(li,37u),2.),H=a*(.7+1.3*h1(li,38u)); float x=rnd()*2.-1.; float str=(rnd()-.5)*.35; vec3 bt=cross(b,t); vec3 dd=normalize(b+t*tan(a*x)+bt*str*a*(1.-x*x)); p=dd*(1.+H*(1.-x*x)*(1.+str))+g3()*.0035; c=vec3(1.,.26,.07)*.22; s=.005; d=0.; }
    else { vec3 q=dirU(); float st=pow(.5+.5*noise(q*4.5),2.5); p=q*(1.+(-log(rnd()+.001))*.30*(.25+st*1.8)); c=vec3(1.,.55,.28)*.07*st; s=.009; d=0.; }` },
  remnant: { a: 0, g: `
    vec3 q=dirU(); vec3 w=noised(q*2.0+3.).yzw*.50+noised(q*4.6+1.).yzw*.20+noised(q*10.).yzw*.060; vec3 dd=normalize(q-w+dot(w,q)*q); float f=noise(dd*2.1+8.),f2=noise(dd*6.);
    if(g<.50){ p=dd*(1.55+.42*f+.22*f2+.05*rnd()); float t=smoothstep(-.3,.4,f2+f); c=mix(vec3(1.,.20,.10),vec3(1.,.62,.22),t)*(.030+.16*rnd()*rnd()); s=.0060; }
    else if(g<.72){ float R=pow(rnd(),.5); p=dd*R*(1.40+.35*f)+g3()*.03; c=mix(vec3(.45,.65,1.),vec3(.10,.28,.80),R)*.026; s=.009; }
    else if(g<.93){ p=dd*(1.98+.34*f+.10*f2+.10*rnd()); c=mix(vec3(.05,.55,.55),vec3(.25,.30,.95),smoothstep(-.3,.3,f))*(.020+.075*rnd()); s=.0065; }
    else if(g<.94){ p=g3()*.016; c=vec3(.7,.85,1.)*.7; s=.005; }
    else { p=dirU()*(2.5+4.*rnd()); c=vec3(.5,.6,1.)*(.05+.8*pow(rnd(),9.)); }
    p*=vec3(1.18,.94,1.05); d=0.;` },
  galaxy: { a: 0, g: `
    if(g<.15){ p=g3()*vec3(.34,.22,.34); p*=.35+.65*rnd(); if(rnd()<.35){ p=vec3((rnd()*2.-1.)*.62,g2().x*.05,g2().x*.075); p.xz=rot(-.5)*p.xz; } c=mix(vec3(1.,.70,.40),vec3(1.,.76,.48),rnd())*.017; }
    else if(g<.80){ float r=.42-log(1.-rnd()*.965)*.86; float arm=floor(rnd()*4.); float sp=log(r/.42)/tan(.235); float o=g2().x*(.20+.10*r/3.)*(arm<2.?1.:1.35); float a=arm*PI*.5+sp+o/max(.45,r*.7); vec4 cl=noised(vec3(r*cos(a),r*sin(a),0.)*3.2+5.); p=vec3(r*cos(a),g2().x*.030*(1.+.3*r),r*sin(a)); p.xz-=cl.yz*.045;
      float y=smoothstep(.3,2.3,r); c=mix(vec3(1.,.72,.46),vec3(.26,.46,1.),y)*(.10+.10*cl.x)*mix(.20,1.05,smoothstep(.3,1.9,r)); float dust=smoothstep(-.42,-.2,o)*(1.-smoothstep(-.18,-.04,o)); c*=mix(1.,.30,dust); c=mix(c,c*vec3(1.,.55,.36),dust); if(rnd()<.05&&cl.x>.05){ c=vec3(1.,.20,.34)*.42; s=.008; } if(rnd()<.03) c=vec3(.6,.78,1.)*.8; if(arm>=2.) c*=.62; }
    else if(g<.94){ float r=-log(1.-rnd()*.97)*.95; float a=TAU*rnd(); p=vec3(r*cos(a),g2().x*.055,r*sin(a)); c=mix(vec3(1.,.70,.45),vec3(.35,.45,.85),smoothstep(.2,2.2,r))*mix(.010,.05,smoothstep(.2,2.,r)); }
    else { p=dirU()*(4.+11.*rnd()); c=mix(vec3(.6,.7,1.),vec3(1.,.8,.6),rnd())*(.10+1.6*pow(rnd(),8.)); s=.012; }
    d=0.;` },
  disk: { a: 0, g: `
    if(g<.07){ p=g3()*.045; c=vec3(1.,.70,.38)*.05; s=.006; }
    else if(g<.95){ float r=0.; for(int i=0;i<10*uN;i++){ r=.30+3.3*pow(rnd(),.8); float gp=exp(-pow((r-1.)/.075,2.))+exp(-pow((r-1.72)/.10,2.))+exp(-pow((r-2.6)/.13,2.))*.9; float rg=.62+.38*sin(r*31.+2.*sin(r*7.)); if(rnd()<rg*(1.-gp*.97)) break; } float a=TAU*rnd(); float wv=noise(vec3(cos(a),sin(a),r)*2.); p=vec3(r*cos(a),g2().x*.018*(.5+r*r*.6)+wv*.02*r,r*sin(a)); c=mix(vec3(1.,.55,.22),vec3(.55,.30,.26),smoothstep(.3,1.5,r)); c=mix(c,vec3(.26,.36,.62),smoothstep(1.5,3.3,r)); c*=mix(.075,.16,smoothstep(.3,1.6,r))*(1.2-.24*r)*(.6+.8*rnd()); if(g>.93){ vec2 pl=vec2(cos(2.1),sin(2.1))*1.; vec3 b=dirU()*.045*pow(rnd(),.4); p=vec3(pl.x,0,pl.y)+b; c=vec3(1.,.6,.3)*.14; } s=.006; }
    else { p=dirU()*(5.+10.*rnd()); c=vec3(.6,.7,1.)*(.08+1.4*pow(rnd(),9.)); s=.012; } d=0.;` },
  earth: { a: 0, head: `uniform sampler2D uLand; uniform vec2 uCity[72];
    float land(vec3 v){ float la=asin(clamp(v.y,-1.,1.)),lo=atan(v.x,v.z); return texture(uLand,vec2(lo/TAU+.5,.5-la/PI)).r; }
    vec3 ll(vec2 q){ q*=PI/180.; return vec3(cos(q.x)*sin(q.y),sin(q.x),cos(q.x)*cos(q.y)); }`, g: `
    vec3 v=dirU();
    if(g<.66){ vec3 jt=noised(v*40.).yzw*.006; float L=land(normalize(v+jt)); n=v; e=0.; s=.0052; float la=abs(v.y); float nz=fbm(v*7.),n2=fbm(v*22.);
      if(L>.5){ float dry=smoothstep(.10,.34,la)*(1.-smoothstep(.48,.64,la)); float ds=dry*smoothstep(-.12,.12,nz+.06); vec3 gr=mix(vec3(.05,.20,.07),vec3(.13,.24,.09),n2+.5); c=mix(gr,vec3(.62,.43,.22),ds); c=mix(c,vec3(.24,.22,.13),smoothstep(.75,.9,la)); c=mix(c,vec3(.85,.92,1.),smoothstep(.90,.95,la+nz*.06)); c*=.75+.6*n2; p=v*(1.001+.004*max(n2,0.)); c*=.62; }
      else { float cst=land(normalize(v+noised(v*9.).yzw*.02)); c=mix(vec3(.010,.050,.17),vec3(.02,.15,.26),cst*.8)*(.9+.5*nz); c=mix(c,vec3(.8,.9,1.),smoothstep(.955,.975,la+nz*.05)*step(0.,v.y)); p=v; c*=.72; } }
    else if(g<.81){ for(int i=0;i<14*uN;i++){ vec3 w=v; w.xz=rot(v.y*v.y*1.2)*w.xz; vec3 q=w*vec3(2.0,2.9,2.0); q+=noised(q*1.3).yzw*.60+noised(q*3.1).yzw*.16; float f=fbm(q)+.25*fbm(q*3.7); float band=.10*cos(asin(v.y)*6.); if(rnd()<smoothstep(.02,.34,f+band)) break; v=dirU(); } n=v; p=v*(1.010+.006*rnd()); c=vec3(.95,.98,1.)*.17; e=0.; s=.0056; d=0.; }
    else if(g<.90){ n=v; p=v*(1.012+.040*rnd()*rnd()); c=vec3(.08,.30,1.)*.020; e=.0; s=.010; d=0.; }
    else if(g<-1.){ int ci=int(rnd()*rnd()*72.); vec2 q=uCity[ci]; float sp=.35+3.2*rnd()*rnd()*rnd(); q+=g2()*sp*vec2(.9,1.2); v=ll(q); if(land(v)<.5){ v=ll(uCity[ci]+g2()*.3);} n=v; p=v*1.004; c=vec3(1.,.66,.28)*(.35+.7*exp(-sp)); e=2.; s=.0042; d=0.; }
    else if(g<.915){ n=v; p=v*.20+vec3(-3.4,1.15,-3.2); float f=fbm(v*3.); c=vec3(.75,.74,.70)*(.30+.34*f); e=0.; s=.004; }
    else { p=dirU()*(9.+9.*rnd()); c=mix(vec3(.6,.7,1.),vec3(1.,.85,.7),rnd())*(.10+1.8*pow(rnd(),10.)); s=.014; d=0.; }` },
  dna: { a: 0, g: `
    float bp=floor((rnd()-.5)*104.); float x0=bp*.158; float a0=bp*.598; uint bi=uint(int(bp)+500); float ty=h1(bi,41u); vec3 ca=vec3(.10,.55,1.),cb=vec3(1.,.45,.16); if(ty>.5){ ca=vec3(.12,.85,.62); cb=vec3(.85,.22,.62); } if(h1(bi,42u)>.5){ vec3 t=ca; ca=cb; cb=t; }
    if(g<.30){ float sd=rnd()<.5?0.:2.35; float x=(rnd()-.5)*16.4; float a=x/.158*.598+sd; vec3 ax=vec3(x,.66*cos(a),.66*sin(a)); vec3 tg=normalize(vec3(.158,-.66*.598*sin(a),.66*.598*cos(a))); vec3 u=vec3(0,cos(a),sin(a)); vec3 w=cross(tg,u); float q=TAU*rnd(); n=u*cos(q)+w*sin(q); p=ax+n*.040; c=vec3(.55,.68,.95)*.17; e=0.; }
    else if(g<.52){ float sd=rnd()<.5?0.:2.35; float a=a0+sd; n=dirU(); p=vec3(x0,.68*cos(a),.68*sin(a))+n*.092; c=(rnd()<.5?vec3(1.,.80,.50):vec3(1.,.74,.42))*.20; e=0.; }
    else if(g<.86){ vec3 A=vec3(x0,.60*cos(a0),.60*sin(a0)),B=vec3(x0,.60*cos(a0+2.35),.60*sin(a0+2.35)); float k=floor(rnd()*9.); float t=(k+.5)/9.; vec3 sd=normalize(cross(B-A,vec3(1,0,0))); vec3 o=sd*((mod(k,2.)-.5)*.10+.10*sin(t*PI)); n=dirU(); p=mix(A,B,t)+o+n*.058; c=(t<.5?ca:cb)*.20; e=0.; if(abs(t-.5)<.06){ c=vec3(1.)*.10; p=mix(A,B,t)+dirU()*.02; } }
    else { float r=.9+5.*rnd(); float a=TAU*rnd(); p=vec3((rnd()-.5)*18.,r*cos(a),r*sin(a)); c=mix(vec3(.15,.45,.9),vec3(.1,.8,.7),rnd())*(.05+.5*pow(rnd(),8.)); s=.010; d=0.; }` },
  whale: { a: 3, sdf: `float map(vec3 p){ vec3 q=vec3(p.x,p.y,abs(p.z)); float d=ell(p-vec3(.35,0,0),vec3(1.25,.40,.38)); d=smin(d,ell(p-vec3(1.10,-.02,0),vec3(.82,.25,.27)),.18); d=smin(d,ell(p-vec3(1.0,-.15,0),vec3(.80,.23,.26)),.10);
      d=smin(d,cap(p*vec3(1,1,1.15),vec3(-.35,.02,0),vec3(-2.2,.07,0),.31,.050),.28); d=smin(d,ell(p-vec3(-.55,.345,0),vec3(.20,.10,.035)),.08);
      vec3 f=q-vec3(-2.24,.07,.04); f.xz=rot(-.48)*f.xz; d=smin(d,ell(f-vec3(-.02,0,.34),vec3(.155,.026,.40)),.07);
      vec3 D=normalize(vec3(-.62,-.38,.85)); vec3 W=normalize(cross(D,vec3(0,1,0))); vec3 U=cross(W,D); vec3 r=q-vec3(.78,-.20,.24); float al=dot(r,D); vec3 l=vec3(al-.56,dot(r,W)-.05*sin(al*3.),dot(r,U)); d=smin(d,ell(l,vec3(.64,.125,.032)),.06); return d*.8; }`, g: `
    if(g<.70){ surf(vec3(-.3,-.12,0),vec3(2.45,.62,1.2),.018,p,n); float bel=smoothstep(.12,-.45,n.y+p.y*.8); float body=smoothstep(.45,.38,abs(p.z)); float gv=smoothstep(.0,.3,p.x)*bel*body; float an=atan(p.z,-p.y-.0); float st=smoothstep(.1,.7,sin(an*30.)); c=mix(vec3(.075,.17,.32),vec3(.50,.70,.86),bel*mix(.85,1.,body)); c*=mix(1.,.25+.75*st,gv); float m=fbm(p*5.); c*=.85+.7*m; if(noise(p*17.)>.42&&p.x>.6) c+=.22; if(rnd()<.018) c=vec3(.5,.9,1.)*1.3; vec3 ey=vec3(1.28,-.05,.265*sign(p.z)); float de=distance(p,ey); if(de<.028) c=vec3(1.4,1.2,.8)*step(.012,de)*.6; c*=.42; e=0.; s=.0054; }
    else if(g<.80){ p=(rnd3()-.5)*vec3(14.,7.,9.); p.y=min(p.y-.6,1.6); c=vec3(.3,.7,.9)*(.03+.8*pow(rnd(),10.)); s=.008+.012*pow(rnd(),6.); d=0.; }
    else if(g<.88){ float k=floor(rnd()*15.); float x=(h1(uint(k),51u)-.5)*9.,z=(h1(uint(k),52u)-.6)*6.; float t=rnd(); vec3 q=vec3(x,1.65,z)+vec3(-.55,-1.,.15)*t*4.6; q.xz+=g2()*(.05+.16*t)*(1.+h1(uint(k),53u)); p=q; c=vec3(.12,.45,.62)*.055*(1.-t); s=.014; d=0.; }
    else { p=vec3((rnd()-.5)*18.,2.2,(rnd()-.55)*14.); float w=noised(vec3(p.xz*1.3,1.)).x; vec3 u=noised(vec3(p.xz*1.1,0.)).yzw*.42+noised(vec3(p.xz*2.6,4.)).yzw*.11; p.xz-=u.xy; c=vec3(.30,.75,.95)*.16; s=.010; d=0.; }` },
  tree: { a: 4, head: `uniform sampler2D uTree;`, lib: LAND_SKY, g: `
    int k=int(rnd()*4095.99);
    if(g<.34){ vec4 A=texelFetch(uTree,ivec2(k,0),0),B=texelFetch(uTree,ivec2(k,1),0); float t=rnd(); vec3 dd=normalize(B.xyz-A.xyz+1e-6); vec3 u=normalize(cross(dd,vec3(.31,.2,.9))),v=cross(dd,u); float a=TAU*rnd(); n=u*cos(a)+v*sin(a); float r=mix(A.w,B.w,t); r*=1.+.22*noise(vec3(a*1.6,(A.xyz+dd*t).yy*vec2(3.,9.)))*step(.012,r); p=mix(A.xyz,B.xyz,t)+n*r; c=mix(vec3(.30,.17,.12),vec3(.50,.27,.20),rnd())*.34; e=0.; s=.0048; }
    else if(g<.785){ vec4 L=texelFetch(uTree,ivec2(k,2),0); vec3 o=g3(); p=L.xyz+o*.040; n=normalize(p-vec3(0,.55,0)+o*.02); float q=rnd(); c=mix(vec3(1.,.22,.38),vec3(1.,.66,.70),q)*(.018+.050*rnd()*rnd()); if(rnd()<.03) c=vec3(1.,.90,.80)*.42; e=.40; s=.0062; d=0.; n*=.6; }
    else if(g>=.785&&g<.80){ p=vec3((rnd()-.5)*3.6,rnd()*2.4-.9,(rnd()-.5)*3.6); c=vec3(1.,.42,.54)*.20; s=.0075; d=0.; }
    else if(g<.93){ grass(p,c,s); p.y-=.10; if(length(p.xz)<1.9&&rnd()<.35){ c=vec3(1.,.5,.58)*.20; s=.006; } d=0.; }
    else { sky(p,c,s); c*=.9; d=0.; }` },
  fetus: { a: 6, sdf: `float map(vec3 p){ vec3 q=vec3(p.x,p.y,abs(p.z)); vec3 h=p-vec3(.13,.40,0); h.xy=rot(.42)*h.xy; float d=ell(h,vec3(.375,.325,.285)); // 颅
      d=smin(d,ell(p-vec3(.335,.245,0),vec3(.165,.185,.185)),.16); // 脸
      d=smin(d,ell(p-vec3(.505,.262,0),vec3(.040,.034,.036)),.045); // 鼻
      d=smin(d,ell(p-vec3(.468,.170,0),vec3(.036,.026,.050)),.035); d=smin(d,ell(p-vec3(.415,.105,0),vec3(.055,.046,.066)),.05); // 唇 颏
      d=smin(d,ell(q-vec3(.36,.20,.105),vec3(.085,.085,.075)),.07); // 颊
      float ey=length((q-vec3(.452,.315,.115))*vec3(1.,2.6,1.)); d+=.012*exp(-ey*ey*900.);
      vec3 er=q-vec3(.055,.285,.268); er.xy=rot(.2)*er.xy; float ea=length(vec2(length(er.xy*vec2(1.25,.9))-.052,er.z))-.016; d=smin(d,ea,.02);
      d=smin(d,cap(p,vec3(.02,.20,0),vec3(-.12,.02,0),.17,.20),.12); // 颈背
      float b=ell(p-vec3(-.115,-.10,0),vec3(.265,.285,.235)); b=smin(b,ell(p-vec3(-.03,-.30,0),vec3(.262,.235,.225)),.14); b=smin(b,ell(p-vec3(-.115,-.50,0),vec3(.215,.195,.215)),.14); d=smin(d,b,.10);
      float l=cap(q,vec3(-.06,-.53,.125),vec3(.36,-.235,.165),.122,.088); l=smin(l,cap(q,vec3(.36,-.235,.165),vec3(.235,-.59,.105),.080,.050),.05); l=smin(l,cap(q,vec3(.225,-.62,.10),vec3(.375,-.675,.085),.050,.034),.035); d=smin(d,l,.045);
      float s=p.z>0.?1.:0.; vec3 el=mix(vec3(.20,-.10,.285),vec3(.17,-.13,.27),s), hd=mix(vec3(.43,-.045,.10),vec3(.44,.045,.13),s); float a=cap(q,vec3(-.06,.02,.215),el,.074,.056); a=smin(a,cap(q,el,hd,.054,.034),.04); a=smin(a,ell(q-hd-vec3(.03,.028,-.02),vec3(.052,.044,.040)),.03);
      for(int i=0;i<4*uN;i++){ float fi=float(i); vec3 b0=hd+vec3(.055+.006*fi,.050-.022*fi,-.02); a=smin(a,cap(q,b0,b0+vec3(.028,.018-.006*fi,-.030),.014,.011),.010); } d=smin(d,a,.028); return d*.85; }`, g: `
    vec3 hc=vec3(.02,-.10,.10);
    if(g<.66){ surf(vec3(0.,-.03,0),vec3(.62,.82,.40),.012,p,n); c=mix(vec3(1.,.46,.30),vec3(1.,.66,.48),fbm(p*6.)+.5)*.105; float vn=pow(1.-min(1.,abs(noise(p*8.+noised(p*4.).yzw*.3))*5.),4.); c=mix(c,vec3(.9,.10,.08)*.11,vn*.6); e=0.; s=.0040; }
    else if(g<.70){ p=hc+g3()*.05; c=vec3(1.,.2,.1)*.16; s=.006; d=0.; }
    else if(g<.80){ float t=rnd(); vec3 a=vec3(.20,-.30,.0),b=vec3(.95,-.42,.55),cc=vec3(.95,-1.15,-.1),dd=vec3(-.35,-1.32,-.35); float u=1.-t; vec3 P0=a*u*u*u+b*3.*u*u*t+cc*3.*u*t*t+dd*t*t*t; vec3 T0=normalize((b-a)*u*u+(cc-b)*2.*u*t+(dd-cc)*t*t); vec3 U=normalize(cross(T0,vec3(.2,1,.3))),W=cross(T0,U); float sw=t*46.; float ph=TAU*floor(rnd()*3.)/3.+sw; vec3 ct=P0+(U*cos(ph)+W*sin(ph))*.026; float q=TAU*rnd(); n=U*cos(q)+W*sin(q); p=ct+n*.024; c=mix(vec3(.75,.22,.30),vec3(.45,.40,.80),mod(floor(ph),2.)*.0+rnd()*.5)*.18; e=0.; s=.0042; }
    else if(g<.93){ vec3 q=dirU(); vec3 w=noised(q*1.8).yzw*.22+noised(q*5.).yzw*.07; q=normalize(q-w); float f=noise(q*2.); p=q*vec3(1.42,1.50,1.35)*(1.+.08*f+.03*rnd()); c=vec3(1.,.22,.12)*.026; s=.009; d=0.; }
    else { p=dirU()*(.7+.8*rnd()); c=vec3(1.,.55,.35)*(.008+.45*pow(rnd(),12.)); s=.007; d=0.; }` },
  people1: { a: 7, lib: LAND_SKY, sdf: PERSON + `uniform float uWho; const vec3 BA=vec3(-.27,-.9,0),BB=vec3(.26,-.9,.0); const vec3 HM=vec3(-.035,-.235,-.01);
      float mA(vec3 p){ vec3 q=(p-BA)/1.02; return person(q,1.,vec3(-.150,.42,-.01),(HM-BA)/1.02,.40,0.)*1.02; }
      float mB(vec3 p){ vec3 q=(p-BB)/1.70; return person(q,0.,(HM+vec3(0,.02,0)-BB)/1.70,vec3(.150,.46,-.01),.33,0.)*1.70; }
      bool WA; float map(vec3 p){ return WA?mA(p):mB(p); }`, g: `
    if(g<.60){ WA=g<.36; if(WA) surf(BA+vec3(.02,.52,0),vec3(.28,.54,.12),.010,p,n); else surf(BB+vec3(0,.86,0),vec3(.36,.88,.21),.012,p,n); c=WA?wear((p-BA)/1.02,1.,.40,vec3(1.,.46,.16),vec3(.42,.22,.13),vec3(.20,.22,.36))*.115:wear((p-BB)/1.70,0.,.33,vec3(.28,.46,.95),vec3(.20,.15,.17),vec3(.13,.16,.28))*.12; c*=.8+.6*fbm(p*9.); if(rnd()<.03) c*=3.; e=0.; s=.0040; }
    else if(g<.80){ grass(p,c,s); d=0.; } else { sky(p,c,s); d=0.; }` },
  people2: { a: 7, lib: LAND_SKY, sdf: PERSON + `const vec3 BA=vec3(-.27,-.9,0),BB=vec3(.26,-.9,.0); const vec3 HM=vec3(-.005,-.135,-.01);
      float mA(vec3 p){ vec3 q=(p-BA)/1.74; return person(q,0.,vec3(-.148,.455,-.01),(HM-BA)/1.74,.465,0.)*1.74; }
      float mB(vec3 p){ vec3 q=(p-BB)/1.56; q.z+=.16*max(0.,q.y-.55)*max(0.,q.y-.55)*2.2; return person(q,.12,(HM+vec3(0,.02,0)-BB)/1.56,vec3(.140,.46,-.03),.33,0.)*1.56; }
      bool WA; float map(vec3 p){ return WA?mA(p):mB(p); }`, g: `
    if(g<.60){ WA=g<.36; if(WA) surf(BA+vec3(.0,.88,0),vec3(.36,.90,.20),.012,p,n); else surf(BB+vec3(0,.80,-.03),vec3(.34,.82,.23),.012,p,n); c=WA?wear((p-BA)/1.74,0.,.465,vec3(1.,.46,.16),vec3(.34,.18,.11),vec3(.18,.20,.34))*.115:wear((p-BB)/1.56,.12,.33,vec3(.28,.46,.95),vec3(.80,.82,.90),vec3(.13,.16,.28))*.12; c*=.8+.6*fbm(p*9.); if(rnd()<.03) c*=3.; e=0.; s=.0040; }
    else if(g<.80){ grass(p,c,s); d=0.; } else { sky(p,c,s); d=0.; }` },
  body: { a: 8, sdf: PERSON + `float map(vec3 p){ vec3 q=(p+vec3(0,1.05,0))/2.1; q.z=-q.z; return person(q,0.,vec3(-.205,.485,-.035),vec3(.205,.485,-.035),0.,1.)*2.1; }`, g: `
    vec3 hc=vec3(.045,.47,.05);
    if(g<.86){ surf(vec3(0,.0,0),vec3(.52,1.10,.24),.014,p,n); float r=distance(p,hc); float vn=pow(1.-min(1.,abs(noise(p*5.5+noised(p*3.).yzw*.35))*4.6),5.); float v2=pow(1.-min(1.,abs(noise(p*12.+3.))*4.),4.); c=mix(vec3(1.,.55,.26),vec3(.26,.46,1.),smoothstep(.1,1.15,r)); c*=.012+.135*vn+.030*v2; if(rnd()<.25){ p-=n*rnd()*.10; c*=.6; } if(rnd()<.012) c=vec3(1.,.9,.75)*.55; e=.55; s=.0042; d=0.; }
    else if(g<.90){ p=hc+g3()*vec3(.045,.05,.04); c=vec3(1.,.18,.08)*.05; s=.006; d=0.; }
    else { float r=.7+3.2*pow(rnd(),1.5),a=TAU*rnd(); p=vec3(r*cos(a),g2().x*.9,r*sin(a)); c=mix(vec3(.35,.5,1.),vec3(1.,.7,.4),rnd())*(.003+1.1*pow(rnd(),34.)); s=.007; d=0.; }` },
};
let seed = 11;
for (const k in SHAPES) {
  const S = SHAPES[k]; genAnim[k] = S.a;
  SHAPES[k].build = () => {
    const src = GLSL_LIB + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;\n` + (S.head || '') + (S.sdf ? SDF_LIB + S.sdf + SDF_SAMPLE : '') + (S.lib || '') +
      `void main(){ uint id=uint(gl_FragCoord.x)+uint(gl_FragCoord.y)*${SIDE}u; float g=h1(id,0u); RS=pcg(id+${(seed += 77)}u*7919u); rnd(); vec3 p=vec3(0),n=vec3(0),c=vec3(0); float s=.006,e=1.,d=1.;\n{${S.g}}\n o0=vec4(p,s); o1=vec4(max(c,0.),e); o2=vec4(n,d); }`;
    genProg[k] = program(VS_QUAD, src, k);
  };
}
// ── 地球的陆地、城市 ──
{
  const b = atob(LAND), a = new Uint8Array(LAND_W * LAND_H); for (let i = 0; i < a.length; i++) a[i] = (b.charCodeAt(i >> 3) >> (i & 7)) & 1 ? 255 : 0;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); const t = tex(LAND_W, LAND_H, gl.R8, gl.RED, gl.UNSIGNED_BYTE, a, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  const C = [31, 121, 40, 116, 23, 113, 35.7, 139.7, 37.5, 127, 30.6, 114.3, 30.6, 104, 29.5, 106.5, 34.3, 109, 32, 118.8, 30.3, 120.2, 22.5, 114.1, 39, 117.2, 36, 120, 41.8, 123.4, 25, 121.5, 34.7, 135.5, 28.6, 77.2, 19, 72.9, 22.6, 88.4, 23.8, 90.4, 13, 80.2, 13, 77.6, 17.4, 78.5, 24.9, 67, 31.5, 74.3, 13.7, 100.5, 10.8, 106.7, 21, 105.8, 14.6, 121, -6.2, 106.8, 1.35, 103.8, 3.1, 101.7, 35.7, 51.4, 25.2, 55.3, 41, 29, 30, 31.2, 55.7, 37.6, 51.5, 0, 48.9, 2.35, 52.5, 13.4, 50.9, 6.9, 45.5, 9.2, 41.9, 12.5, 40.4, -3.7, 41.4, 2.2, 52.3, 4.9, 48.2, 16.4, 50.4, 30.5, 59.9, 30.3, 6.5, 3.4, -26.2, 28, -1.3, 36.8, 9, 38.7, 40.7, -74, 41.9, -87.6, 34, -118.2, 37.8, -122.4, 29.8, -95.4, 32.8, -96.8, 25.8, -80.2, 33.7, -84.4, 38.9, -77, 42.3, -71, 43.7, -79.4, 47.6, -122.3, 19.4, -99.1, -23.5, -46.6, -22.9, -43.2, -34.6, -58.4, -12, -77, 4.7, -74, -33.9, 151.2, -37.8, 145, 45.7, 126.6, 26.1, 119.3].slice(0, 144);
  while (C.length < 144) C.push(31, 121); genExtra.uLand = t; genExtra.uCity = new Float32Array(C);
}
// ── 一棵树 ──
{
  let sd = 20261222; const r = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296; const seg = [], tips = [];
  const rotv = (d, ang) => { const u = V3.norm(V3.cross(d, [r() - .5, r() - .5, r() - .5])), c = Math.cos(ang), s = Math.sin(ang); return V3.norm(d.map((x, i) => x * c + u[i] * s)); };
  (function grow(p, d, len, rad, n) {
    let q = p, dd = d; const parts = 3; let r0 = rad;
    for (let i = 0; i < parts; i++) { dd = rotv(dd, .16 * r()); dd = V3.norm([dd[0], dd[1] + (n > 6 ? .10 : n < 2 ? -.02 : .07), dd[2]]); const e = q.map((x, k) => x + dd[k] * len / parts), r1 = r0 * .91; seg.push([q, r0, e, r1]); q = e; r0 = r1; if (n <= 3) tips.push(q); }
    if (n <= 0) { tips.push(q); return; }
    const kids = n > 7 ? 3 : r() < .35 ? 3 : 2; for (let i = 0; i < kids; i++) grow(q, rotv(dd, (n > 7 ? .55 : .42) + .38 * r()), len * (.74 + .13 * r()), r0 * (kids === 3 ? .60 : .70), n - 1);
  })([0, -1.02, 0], [0.03, 1, 0], .66, .082, 8);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r() * .4, l = .22 + .2 * r(); seg.push([[Math.cos(a) * .05, -.96, Math.sin(a) * .05], .035, [Math.cos(a) * l, -1.05, Math.sin(a) * l], .008]); }
  const w = seg.map(s => Math.hypot(...V3.sub(s[2], s[0])) * (s[1] + s[3] + .012)), tot = w.reduce((a, b) => a + b); const d = new Float32Array(4096 * 3 * 4); let acc = 0, j = 0;
  for (let i = 0; i < 4096; i++) { const t = (i + .5) / 4096 * tot; while (acc + w[j] < t && j < seg.length - 1) acc += w[j++]; const s = seg[j]; d.set([...s[0], s[1]], i * 4); d.set([...s[2], s[3]], (4096 + i) * 4); d.set([...tips[(r() * tips.length) | 0], 0], (8192 + i) * 4); }
  genExtra.uTree = tex(4096, 3, gl.RGBA32F, gl.RGBA, gl.FLOAT, d);
}
