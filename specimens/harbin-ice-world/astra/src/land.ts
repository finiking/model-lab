import * as THREE from 'three';

// The park opens onto the floodplain. All groups below share a world origin with
// the ice surface, so even the bank at the far side of the river has a shoreline.
type V = [number, number, number];
type Tint = [number, number, number, number, number, number];
const tau = 2 * Math.PI;
const {sin, cos, abs, max, min, floor, hypot} = Math;

function tint(night: number, day: number, n = 1, d = 1): Tint {
  const a = new THREE.Color(night).multiplyScalar(n), b = new THREE.Color(day).multiplyScalar(d);
  return [a.r, a.g, a.b, b.r, b.g, b.b];
}
const shade = (t: Tint, f: number) => t.map(v => v * f) as Tint;
const snow = tint(0x6e98c1, 0xffefef), drift = tint(0x53729a, 0xcdd7eb),
      pine = tint(0x06332c, 0x194a45), twig = tint(0x155849, 0x417766),
      bark = tint(0x241721, 0x593d30),
      firTip = tint(0xa6d7f8, 0xfff5e9), iron = tint(0x201d2c, 0x473c48),
      vermilion = tint(0xb12c21, 0xb33620), timber = tint(0x5a231f, 0x8a4030),
      gilt = tint(0xffac39, 0xe4a33b, 1.6), bright = tint(0xffad36, 0xffae55, 3.1),
      light = tint(0xffcc74, 0xffd88a, 4.1, 1.5), red = tint(0xff2215, 0xfe5336, 2.5);

export function makeLand(scene: THREE.Scene, curve: THREE.CatmullRomCurve3) {
  let seed = 6173;
  const rnd = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const range = (a: number, b: number) => a + (b - a) * rnd();
  const mood = {value: 0}, clock = {value: 0};
  const fog = scene.fog instanceof THREE.FogExp2 ? scene.fog : new THREE.FogExp2(0x335792, 0.0025);
  const uniforms = { mood, clock, haze: { value: fog.color }, density: { value: fog.density } };
  const pos: number[] = [], night: number[] = [], day: number[] = [], faces: number[] = [];
  const windows: number[] = [], lights: number[] = [], colors: number[] = [], sizes: number[] = [];
  const patches:number[]=[], patchUV:number[]=[], patchIndices:number[]=[];
  function contact(x:number,z:number,r:number,lit=false) {
    const c=patches.length/3;
    patches.push(x-r,.035,z-r,x+r,.035,z-r,x+r,.035,z+r,x-r,.035,z+r);
    const flag=lit?1:0;
    patchUV.push(-1,-1,flag,1,-1,flag,1,1,flag,-1,1,flag);
    patchIndices.push(c,c+2,c+1,c,c+3,c+2);
  }
  const topDownPath = curve.getSpacedPoints(256).map(p => [p.x, p.z]);
  function clear(x: number, z: number, width = 11) {
    if (abs(x - 125) < 33 && abs(z + 181) < 32) return false;
    if (hypot(x - topDownPath[0][0], z - topDownPath[0][1]) < 16) return false;
    return !topDownPath.some(([a,b]) => (a-x)**2 + (b-z)**2 < width**2);
  }
  let ox=0, oz=0, c=1, s=0;
  function frame(x=0,z=0, angle=0) { ox=x; oz=z; c=cos(angle); s=sin(angle); }
  function v(p: V, color: Tint, f=1) {
    const [x,y,z] = p, i=pos.length/3;
    pos.push(ox+x*c+z*s, y, oz+z*c-x*s);
    night.push(color[0]*f,color[1]*f,color[2]*f);
    day.push(color[3]*f,color[4]*f,color[5]*f);
    return i;
  }
  function tri(a: V,b: V,d: V,t: Tint,f=1) { faces.push(v(a,t,f),v(b,t,f),v(d,t,f)); }
  function q(a: V,b: V,d: V,e: V,t: Tint,f=1) {
    const i=v(a,t,f);
    v(b,t,f); v(d,t,f); v(e,t,f);
    faces.push(i,i+1,i+2,i+2,i+3,i);
  }
  function dot(x:number,y:number,z:number,col:Tint,r=.12) {
    lights.push(ox+x*c+z*s,y,oz+z*c-x*s);
    colors.push(col[0],col[1],col[2]);
    sizes.push(r);
  }
  // local Y is the bottom of the element
  function box(x:number,y:number,z:number,w:number,h:number,d:number,t:Tint) {
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,u=y+h;
    q([a,y,r],[b,y,r],[b,u,r],[a,u,r],t);
    q([a,y,l],[a,u,l],[b,u,l],[b,y,l],t,.62);
    q([a,y,l],[a,y,r],[a,u,r],[a,u,l],t,.8);
    q([b,y,l],[b,u,l],[b,u,r],[b,y,r],t,.46);
    q([a,u,l],[a,u,r],[b,u,r],[b,u,l],t,1.2);
  }
  function finish(city=false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('midnight',new THREE.Float32BufferAttribute(night,3));
    g.setAttribute('sunrise',new THREE.Float32BufferAttribute(day,3));
    if(city) g.setAttribute('facade',new THREE.Float32BufferAttribute(windows,3));
    g.setIndex(faces);
    const m = new THREE.ShaderMaterial({
      uniforms, side:THREE.DoubleSide,
      vertexShader: `
        uniform float mood, density;
        attribute vec3 midnight, sunrise;
        varying vec3 albedo;
        varying float falloff;
        ${city ? 'attribute vec3 facade; varying vec3 panel;' : ''}
        void main(){
          vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_Position=projectionMatrix*mv;
          float d=length(mv.xyz)*density;
          falloff=1.0-exp(-d*d*${city?'0.84':'1.0'});
          albedo=mix(midnight,sunrise,step(1.5,mood));
          if(mood==1.0) albedo*=vec3(1.20,0.94,0.87);
          ${city ? 'panel=facade;' : ''}
        }`,
      fragmentShader: `
        uniform vec3 haze;
        uniform float mood;
        varying float falloff;
        varying vec3 albedo;
        ${city ? `
          varying vec3 panel;
          float randomCell(vec2 st) {
            vec3 h=fract(vec3(st.xyx)*vec3(0.1031,0.1030,0.0973));
            h+=dot(h,h.yzx+33.33);
            return fract((h.x+h.y)*h.z);
          }` : ''}
        void main(){
          vec3 col=albedo;
          ${city ? `
            if(panel.z>0.0){
              vec2 p=panel.xy;
              float lit=randomCell(floor(p)+panel.z);
              float w=step(0.29,fract(p.x))*step(.5,fract(p.y))*step(.64,lit);
              vec3 lamp=mix(vec3(0.14,0.60,1.0),vec3(1.0,0.51,0.17),step(0.78,lit));
              col+=lamp*w*(mood>1.5?.15:.82);
            }` : ''}
          gl_FragColor=vec4(mix(col,haze,falloff),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const mesh = new THREE.Mesh(g,m);
    mesh.name=city?'Harbin | opposite bank':'Songhua | snowbound park';
    scene.add(mesh);
    pos.length=night.length=day.length=faces.length=windows.length=0;
  }

  // City blocks across the main channel. Seeded sections give an irregular
  // roofline, with smaller, lower buildings around each group of towers.
  const skyline=[tint(0x14213c,0x867e92),tint(0x26335b,0xb2979c),tint(0x1f2d42,0x8a8fa6)];
  const cornice=[tint(0x599dff,0xc7c3d3),tint(0xff974b,0xebc7b1),tint(0xffc98d,0xf6d6bc)];
  function highrise(y:number, w:number,h:number,d:number, t:Tint, lightsOn=true) {
    const x=w/2,z=d/2,u=y+h;
    const wall=(a:V,b:V,span:number,shade:number)=>{
      q(a,b,[b[0],u,b[2]],[a[0],u,a[2]],t,shade);
      const id=lightsOn?floor(range(1,999)):0;
      windows.push(0,0,id, span,0,id, span,h/3.3,id, 0,h/3.3,id);
    };
    wall([-x,y,z],[x,y,z],w/2.2,1);
    wall([x,y,z],[x,y,-z],d/2.2,.56);
    wall([x,y,-z],[-x,y,-z],w/2.2,.94);
    wall([-x,y,-z],[-x,y,z],d/2.2,.74);
    q([-x,u,-z],[-x,u,z],[x,u,z],[x,u,-z],t,1.6);
    windows.push(0,0,0,0,0,0,0,0,0,0,0,0);
  }
  for(let band=0;band<2;band++){
    let a = 0;
    while(a<tau){
      const r = (band===1?418:360) + range(0,24)+24*sin(4*a)+8*cos(13*a);
      const n = max(.1, .57 + .29*cos(a*11+2) + .18*sin(19*a+4));
      const w=range(10,25),d=range(10,23);
      const h = ((band===1?range(23,76):range(10,35))*n+6)*(abs(sin(a))<.21?.59:1);
      frame(sin(a)*r, -cos(a)*r, -a+range(-.36,.36));
      const tint=skyline[floor(rnd()*3)],trim=cornice[floor(rnd()*3)];
      highrise(0,w,h,d,tint);
      if(rnd()<.5) highrise(h,w,.69,d,trim,false);
      if(rnd()<.51) {
        highrise(h+.1,w*.72,h*.12,d*.79,tint);
        if(rnd()<.72) highrise(h*1.12,w*.72,.8,d*.79,trim,false);
      }
      if(h>60&&rnd()<.53) {
        highrise(h,1.4,12,1.4,shade(tint,1.2),false);
        dot(0,h+12,0,red,1.1);
      }
      a+=range(.88,1.6)*w/r;
    }
  }
  finish(true);
  frame();
  // Lattice broadcast tower, revolving restaurant & illuminated antenna.
  function mast(x:number,z:number) {
    frame(x,z,.22);
    const sections = [[0,11],[45,4],[70,3],[76,9],[82,9],[84,4],[104,1.4],[123,.3]];
    for(let j=1;j<sections.length;j++){
      const [y0,r0]=sections[j-1],[y1,r1]=sections[j], N=12;
      const p=(a:number,y:number,r:number):V=>[r*cos(a),y*.80,r*sin(a)];
      for(let i=0;i<N;i++){
        const a=i*tau/N,b=(i+1)*tau/N;
        const warm=j===3||j===4||j===6;
        q(p(a,y0,r0),p(b,y0,r0),p(b,y1,r1),p(a,y1,r1),
          warm?cornice[1]:skyline[1],i%2===1?.6:1);
        if(j<=2 || j===7) {
          q(p(a,y0,r0+.2),p(a+.10,y0,r0+.2),p(b+.1,y1,r1+.2),p(b,y1,r1+.2),cornice[2]);
        }
      }
    }
    dot(0,98.4,0,red,1.8);
    frame();
  }
  mast(-342,-334); mast(345,128);

  // Layers of snow mantle on individual branch fans with a ragged line of
  // spruce needles protruding beneath them. The distant wood uses fewer tiers.
  function fir(x:number,z:number,h:number,lod=1,decor=false,y0=0) {
    frame(x,z,rnd()*tau);
    if(y0===0)contact(x,z,h*.41);
    const spread=range(.165,.238)*h, N=lod===2?11:lod===1?5:4, factor=range(.57,1.02);
    const pale = shade(snow,factor*.82), dark=shade(pine,factor),green=shade(twig,factor);
    if(lod>0)box(0,y0,0,.053*h,.41*h,.053*h,bark);
    for(let k=0;k<N;k++) {
      const t=k/N, r=spread*(1-t*.84), dy=h/N;
      const y=y0+h*(.09+.82*t),top=min(y0+h,y+dy*1.88);
      const count=lod===2?floor(14-5*t):lod===1?7:5, rot=rnd()*tau;
      const p=(a:number,r:number,ht:number):V=>[cos(a)*r,ht,sin(a)*r];
      for(let i=0;i<count;i++) {
        const a=i*tau/count+rot, b=(i+1)*tau/count+rot, mid=(a+b)*.5;
        const f=range(.46,1.03)+.24*cos(a), radius=r*range(.76,1.18);
        const tip:V = [0,top,0];
        if(lod===2){
          const delta=range(-.31,.23)*dy;
          const A=p(a,.54*r,y+.37*dy), B=p(b,.54*r,y+.37*dy);
          const head=p(mid,.53*r,y+.75*dy);
          const L=p(a+.09,.86*radius,y+delta+.22*dy);
          const R=p(b-.09,.84*radius,y+delta+.22*dy);
          const T=p(mid,.99*radius,y+delta+.16*dy);
          const under=p(mid,radius*1.08,y+delta-.19*dy);
          tri(tip,A,head,pale,f*.61);tri(tip,head,B,pale,f*.95);
          tri(A,L,head,pale,f*.78);tri(B,R,head,pale,f*1.16);
          tri(L,T,head,pale,f*.74);tri(R,T,head,pale,f*1.11);
          tri(L,T,under,green,f);tri(R,T,under,dark,f);
          tri(A,L,under,green);tri(B,R,under,dark);
          tri([0,y+.46*dy,0],A,under,dark);tri([0,y+.46*dy,0],under,B,dark);
          tri(tip,p(a,.80*r,y-.1*dy),p(b,.80*r,y-.1*dy),green,f*.68);
          for(let j=0;j<5;j++) {
            const u=(j+.5)/5,ph=a+(b-a)*u;
            const base=p(ph,.70*radius,y+delta+.36*dy),edge=p(ph+.11,.84*radius,y+delta+.14*dy);
            const ends=.91+.24*sin(j*7.31+i*2.59+k*4);
            const ht=y+delta-dy*(.27+.18*sin(13.7*j+k*3));
            tri(base,edge,p(ph-.051,ends*radius,ht),j%2===1?green:dark,f);
          }
          if(k===N-1) tri([0,y0+h+.08*dy,0],p(a,r*.47,top-.74*dy),p(b,r*.47,top-.74*dy),firTip,f);
        } else {
          const A=p(a,r,y+.14*dy),B=p(b,r,y+.14*dy);
          const T=p(mid,radius*1.07,y+.05*dy);
          if(lod===1) {
            tri(tip,A,T,pale,f*.78);tri(tip,T,B,pale,f);
            tri(tip,p(a,r*1.09,y-.11*dy),p(b,r*1.09,y-.11*dy),green,.68);
            tri(p(mid,r*.63,y+.42*dy),A,p(mid,1.18*radius,y-.18*dy),dark,.86);
          } else {
            const e=v(A,green,f),b0=v(B,green,f*.86);
            faces.push(v(tip,pale,f*1.25),e,b0);
          }
        }
      }
    }
    if(decor) {
      const n=floor(7*h);
      for(let j=0;j<n;j++) {
        const f = j/n, angle=f*5.6*tau;
        const r = spread*(1.03-.86*f);
        dot(cos(angle)*r,y0+h*(.15+.77*f),sin(angle)*r,
          j%7===2 ? red : j%5===0? bright : light,range(.065,.117));
      }
      dot(0,y0+h,0,light,.21);
    }
    frame();
  }
  function bank(x:number,z:number,wx:number,wz:number,h:number,alpha=0, forest=false){
    frame(x,z,alpha);
    const n=14, phase=rnd()*tau;
    const ring=(i:number,r:number,y:number):V=>{
      const a=i*tau/n, w=1+.08*sin(4*a+phase)+.06*cos(3*a+phase*.21);
      return [wx*r*w*cos(a),y+h*.04*cos(5*a+phase),wz*r*w*sin(a)];
    };
    const col=forest ? drift : shade(snow,.79);
    const center=v([0,h,0],col,forest?.73:.94);
    for(let j=0;j<3;j++) {
      const r=[.38,.72,1][j],y=[h*.85,h*.43,-.19][j];
      for(let i=0;i<n;i++) v(ring(i,r,y),col,.72+.16*cos(i*tau/n+phase)+.04*j);
      const first=center+1+n*j;
      for(let i=0;i<n;i++) {
        const a=first+i,b=first+(i+1)%n;
        if(j===0)faces.push(center,a,b);
        else faces.push(a,b,a-n,b,b-n,a-n);
      }
    }
    frame();
  }

  // Warm chalets with backlit stalls, painted wainscoting, snowy pitched roofs,
  // pastry displays, glazed red lanterns and scalloped gold string lights.
  function chalet(x:number,z:number,yaw:number,detail=true){
    frame(x,z,yaw);
    const roof=tint(0x5c202b,0x7c1824);
    box(0,0,0,5.4,2.73,3.8,timber);
    box(0,.14,1.92,5.33,1.12,.08,vermilion);
    box(0,1.15,1.94,5,.99,.09,shade(bright,.42));
    for(const slot of [-1.86,-.58,.58,1.86]){
      box(slot,1.49,2.00,.84,.56,.03,bright);
      dot(slot,2.07,2.1,light,.2);
    }
    box(0,.93,2.04,5.36,.17,.57,bark);
    box(0,1.06,2.04,5.36,.046,.58,gilt);
    box(0,2.21,1.96,5.4,.56,.2,vermilion);
    for(const sign of [-1,1]) {
      const e=3.16*sign;
      tri([-2.71,2.58,sign*1.906],[2.71,2.58,sign*1.906],[0,4.22,sign*1.906],timber);
      for(const zz of [-1.91,1.91]) box(sign*2.51,0,zz,.23,2.89,.26,bark);
      box(sign*2.705,1.1,0,.06,1.14,2.55,bright);
      box(sign*2.78,1.05,0,.18,.08,2.86,iron);
      box(sign*2.741,1.05,0,.10,1.25,.12,bark);
      q([0,4.31,-2.46],[0,4.31,2.46],[e,2.61,2.46],[e,2.61,-2.46],roof);
      q([0,4.54,-2.42],[0,4.54,2.44],[e,2.81,2.44],[e,2.81,-2.42],snow,sign===1?.95:.65);
      q([0,4.54,2.44],[0,4.30,2.44],[e,2.59,2.44],[e,2.81,2.44],firTip);
      q([0,4.33,2.46],[0,4.15,2.46],[e,2.44,2.46],[e,2.62,2.46],vermilion);
      q([e,2.61,-2.42],[e,2.81,-2.42],[e,2.81,2.44],[e,2.61,2.44],snow,.85);
      for(let i=0;i<13;i++){
        dot(e*(i+1)/13,4.23-1.71*(i+1)/13,2.49,light,.097);
        dot(e,2.62,-2.3+4.73*i/12,i%3?bright:red,.086);
      }
    }
    for(let i=-2;i<=2;i++)box(i*1.1,1.09,2.05,.09,1.22,.11,timber);
    for(let i=-8;i<=8;i++) dot(i*.325,2.39-.17*abs(cos(i*.40)),2.36,i%3===0?red:light,.114);
    if(detail) {
      box(1.68,3.19,-.88,.6,1.24,.6,timber);
      box(1.68,4.38,-.88,.73,.18,.73,bark);
      box(1.68,4.55,-.88,.75,.10,.75,snow);
      for(let i=-7;i<=7;i++) {
        box(i*.333,.19,1.98,.072,.7,.07,timber);
        box(i*.333,1.13,2.11,.245,range(.10,.27),.23,[gilt,red,timber,pine][floor(rnd()*4)]);
      }
      box(0,.21,1.99,5.27,.064,.08,gilt);
      box(0,1.53,2.02,5.37,.052,.14,bark);
      for(let j=-7;j<=7;j++) {
        const material=[shade(gilt,.76),red,timber,pine][(j+8)%4]
        box(j*.30,1.57,2.11,.122,.19,.122,material);
        box(j*.30,1.75,2.11,.077,.079,.077,material);
      }
      for(const side of [-1,1]) {
        const x0=side*1.44;
        box(x0,1.16,2.13,.33,.4,.19,vermilion);
        box(x0,1.53,2.13,.252,.264,.21,shade(bright,.61));
        box(x0,1.78,2.13,.31,.12,.234,iron);
      }
      for(const xx of [-2.58,2.58]) {
        box(xx,1.68,2.32,.35,.55,.34,red);
        box(xx,2.18,2.32,.39,.11,.39,iron);
        box(xx,1.66,2.32,.34,.07,.34,gilt);
        box(xx,1.4,2.32,.055,.26,.055,bright);
        dot(xx,1.95,2.51,red,.34);
      }
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        const p=(angle:number,r:number):V=>[sin(angle)*r,3.35+cos(angle)*r,2.09];
        tri(p(a-.39,.186),p(a,.504),p(a+.39,.186),light);
        tri([0,3.35,2.09],p(a-.39,.19),p(a+.39,.19),bright);
      }
    }
    frame();
  }

  function garland(a: V,b: V,sag: number,spacing=.48) {
    const dx=b[0]-a[0], dz=b[2]-a[2], n=max(5,floor(hypot(dx,dz)/spacing));
    const p=(t:number,h=0):V=>[a[0]+dx*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)+h,a[2]+dz*t];
    for(let i=1;i<=n;i++){
      q(p((i-1)/n),p(i/n),p(i/n,.033),p((i-1)/n,.033),iron);
      const [x,y,z]=p(i/n,-.085);
      dot(x,y,z,i%6===0?red:i%3===1?bright:light,.141);
    }
  }
  const mainStalls=[[-25,48],[-31,40],[-35,30],[-42,24],[-56,12],[30,23],[37,16]];
  for (const [x,z] of mainStalls) {
    if(!clear(x,z,9.08))continue;
    chalet(x,z,x<0?.60:-.5);
    bank(x-2, z-1, 7,3,.35,.25);
  }
  const wires: V[][]=[
    [[-26,4.65,54],[-23,4.84,44],[-28,4.68,36],[-32,5.1,25],[-40,4.64,18],[-48,4.75,13]],
    [[26,4.7,24],[28,4.4,19],[35,4.82,13]]
  ];
  for(const group of wires) {
    for(let i=0;i<group.length;i++) {
      const [x,h,z]=group[i];
      box(x,0,z,.096,h,.096,iron);
      box(x,h,z,.22,.17,.22,bright);
      if(i)garland(group[i-1],group[i],1.23);
    }
  }
  for (const [x,z,h] of [[-29,54,11],[-24.8,56,6.7],[-30,48,13.2],[-32.4,47,6.1],
    [-28.6,43.5,8.3],[-35,36,10.4],[-39,37,7.1],[-40,31,13.4],[-36,24,6.8],
    [-48,23,10.7],[-46,17,8.6],[-55,19,12.1],[34,23,8.2],[28,17,6.8],[42,14,9.3]]) {
    if(!clear(x,z,9.6))continue;
    bank(x,z,3.1,2.7,.47);
    fir(x,z,h,(z>=27||x<-37)?2:1,true);
  }
  finish();

  // Small, irregular groves following the edges of the promenades, with clear
  // sight lines through the infield and a wide berth for the whole sled ride.
  function grove(x:number,z:number,w:number,d:number,count:number,ht:number,lod:number){
    if(clear(x,z,max(w,d)*.84+5)) {
      const h=range(.42,1.33);
      if(w<10&&d<17)bank(x,z,w,d,h,0,true);
    }
    const taken:number[][]=[];
    for(let i=0;i<count;i++){
      const a=rnd()*tau,r=Math.sqrt(rnd());
      const xx=x+cos(a)*r*w,zz=z+sin(a)*r*d;
      const h=(1.24-r*.47)*range(.58,1.25)*ht;
      if(!clear(xx,zz)||taken.some(([tx,tz])=>hypot(xx-tx,zz-tz)<h*.28))continue;
      taken.push([xx,zz]);
      fir(xx,zz,h,lod,rnd()<.064 && lod>0);
      if(i%9===0) bank(xx,zz,h*.39,h*.31,h*.046,a);
    }
  }
  for(const [x,z,w,d,n,h] of [
    [-63,2,9,16,23,11],[-72,28,12,16,29,11],[-80,-19,21,23,42,12],
    [-67,-37,22,11,24,9],[-57,-53,30,13,45,12],[-21,-40,14,11,12,7],
    [21,-43,12,10,14,7],[46,-49,9,14,19,11],[89,-18,12,25,27,11],
    [78,18,14,13,24,12],[62,43,12,15,16,10],[56,76,12,17,28,9],
    [-57,66,13,19,24,13],[-37,84,9,14,13,10],[-54,110,5,18,21,12],
    [26,123,27,10,27,11],[-14,115,10,9,18,8]
  ]) grove(x,z,w,d,n,h,1);

  // A second row of stalls at the wheel station and on the north promenade.
  for(const [x,z,n] of [[-87,-61,6],[-8,-55,4],[18,-139,7],[80,-143,8],[-130,42,6],[-32,142,6]]) {
    for(let j=0;j<n;j++) {
      const xx=x+j*7.75,zz=z+2.5*sin(j*.74);
      if(!clear(xx,zz,12))continue;
      chalet(xx,zz,z>100?Math.PI:0,false);
      if(j!==n-1)garland([xx+2.4,3.12,zz+1.8],[xx+5.34,3.12,z+2.5*sin((j+1)*.74)+1.8],.55);
    }
  }

  // Paired strings of lanterns mark the two paths from the ascent castle to
  // the wheel, skirting tree clusters and the low end of the slide.
  function lanternPath(points:number[][]){
    const path=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)));
    const n=Math.ceil(path.getLength()/6.4);
    for(const dir of [-1,1]){
      let prev:V|undefined;
      for(let i=0;i<=n;i++){
        const p=path.getPointAt(i/n),t=path.getTangentAt(i/n);
        const x=p.x+3.25*t.z*dir,z=p.z-3.25*t.x*dir;
        const h=i%4===0?3.3:1.93;
        if(!clear(x,z,9)){prev=undefined;continue}
        box(x,0,z,.154,h,.154,iron);
        box(x,h-.28,z,.42,.61,.42,bright);
        box(x,h+.33,z,.52,.12,.52,vermilion);
        dot(x,h+.5,z,light,.67);
        contact(x,z,4.5,true);
        const pt:V=[x,h+.45,z];
        if(prev)garland(prev,pt,.68,.89);
        prev=pt;
      }
    }
  }
  lanternPath([[-145,-18],[-116,-39],[-80,-52],[-28,-62],[-7,-45],[59,-45]]);
  lanternPath([[-110,-132],[-75,-110],[-18,-111],[28,-128],[69,-123],[111,-137],[151,-157]]);
  lanternPath([[-82,67],[-51,47],[-65,25],[-82,14],[-107,-7],[-123,-31]]);
  lanternPath([[127,-123],[119,-90],[120,-30],[95,20],[83,63],[61,89]]);
  // Long sight lines across the empty frozen channel between these treed
  // peninsulas and the continuous waterfront at the foot of the city.
  for(const [x,z,w,d,n,h] of [
    [-155,-146,42,20,60,15],[-109,-126,19,14,34,13],[-67,-127,32,16,43,11],
    [-23,-162,49,23,53,13],[48,-168,33,17,32,9],[166,-155,18,42,35,11],
    [146,-89,26,34,55,14],[-156,0,25,40,66,13],[-146,68,34,23,43,12],
    [145,27,29,42,76,15],[94,103,27,39,73,12],[-137,114,31,22,55,11],
    [-40,163,57,14,57,11],[85,172,54,18,55,14],[-186,-41,17,33,46,12],
    [-93,180,32,19,53,10],[127,-211,56,19,43,14]
  ])grove(x,z,w,d,n,h,0);
  for(let i=0;i<95;i++) {
    const a=tau*i/95;
    const r=320+25*sin(4*a)+9*cos(13*a)+range(-5,5);
    const x=r*sin(a),z=-r*cos(a);
    bank(x,z,range(26,49),range(23,45),range(2.1,6.2),-a,true);
    for(let j=0;j<7;j++){
      const xx=x+range(-17,17),zz=z+range(-17,17);
      fir(xx,zz,range(6,18),0,false,1.6);
    }
    for(let j=0;j<4;j++){
      const b=a+tau*j/(95*4),rw=r-27;
      dot(sin(b)*rw,range(3.3,4.7),-cos(b)*rw,light,.54);
    }
  }
  finish();

  // Thin radial patches tie the treeline and the path lamps to the snow.
  const carpet=new THREE.BufferGeometry();
  carpet.setAttribute('position',new THREE.Float32BufferAttribute(patches,3));
  carpet.setAttribute('patchCoord',new THREE.Float32BufferAttribute(patchUV,3));
  carpet.setIndex(patchIndices);
  const shadows=new THREE.Mesh(carpet,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 patchCoord;
      varying vec3 local;
      varying float opacity;
      uniform float density;
      void main() {
        local=patchCoord;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        float d=length(mv.xyz)*density;
        opacity=exp(-d*d);
      }`,
    fragmentShader:`
      varying vec3 local;
      varying float opacity;
      uniform float mood;
      void main() {
        float shade=1.-smoothstep(0.,1.,length(local.xy));
        vec4 c=local.z<.5 ? vec4(.002,.01,.028,.72) :
          vec4(1.38,.49,.11,mood>1.5?.11:.29);
        gl_FragColor=vec4(c.rgb,c.a*shade*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  shadows.name='Songhua | shadows and lantern pools';
  shadows.renderOrder=-1;
  scene.add(shadows);
  const glow = new THREE.BufferGeometry();
  glow.setAttribute('position',new THREE.Float32BufferAttribute(lights,3));
  glow.setAttribute('rgb',new THREE.Float32BufferAttribute(colors,3));
  glow.setAttribute('radius',new THREE.Float32BufferAttribute(sizes,1));
  const bulbs = new THREE.Points(glow,new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 rgb;
      attribute float radius;
      uniform float mood,clock,density;
      varying vec3 energy;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*mv;
        float d=max(-mv.z,.05);
        float blink=.87+.13*sin(clock*2.6+position.x*3.71+position.z);
        energy=rgb*blink*exp(-d*d*density*density)*(mood>1.5?.29:1.);
        gl_PointSize=clamp(radius*4050.0/d,2.,44.);
      }`,
    fragmentShader:`
      varying vec3 energy;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=dot(uv,uv);
        float intensity=exp(-52.*r)+.18*exp(-6.*r);
        gl_FragColor=vec4(energy*intensity,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  bulbs.name='Songhua | garlands';
  scene.add(bulbs);
  return (time:number,index:number,_hero:number)=>{
    mood.value=index; clock.value=time;
    if(scene.fog instanceof THREE.FogExp2){
      uniforms.haze.value=scene.fog.color;
      uniforms.density.value=scene.fog.density;
    }
  };
}
