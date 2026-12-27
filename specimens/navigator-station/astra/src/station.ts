import * as T from 'three';
import { Hardware,TAU,V,X,Y,Z,radial,qx,wedge,annulus,axes,cylinderGeo,bevelGeo } from './hardware';
import type { Materials } from './materials';
import { randomSequence } from './materials';

const unit=V(1,1,1);
function mark(parent:T.Object3D,text:string,width:number,pos:T.Vector3,normal:T.Vector3,up:T.Vector3,color='#d2d8d2',back=''){
  const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d')!;
  if(back){g.fillStyle=back;g.fillRect(0,0,512,96);}
  g.font='bold 65px Menlo, monospace';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(text,256,50,490);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const mesh=new T.Mesh(new T.PlaneGeometry(width,width*96/512),mat);
  const r=up.clone().cross(normal).normalize();mesh.quaternion.copy(axes(r,normal.clone().cross(r),normal));mesh.position.copy(pos);parent.add(mesh);
}
function truss(h:Hardware,m:Materials,x1:number,x2:number,r:number,bays:number){
  const corners=[V(0,r,r),V(0,-r,r),V(0,-r,-r),V(0,r,-r)];
  for(let j=0;j<4;j++){
    const a=corners[j],b=corners[(j+1)%4];
    h.beam(m.silver,V(x1,a.y,a.z),V(x2,a.y,a.z),.085);
    for(let i=0;i<bays;i++){
      const x=x1+(x2-x1)*i/bays,nx=x1+(x2-x1)*(i+1)/bays;
      h.beam(m.steel,V(x,a.y,a.z),V(x,b.y,b.z),.054);
      h.beam(m.silver,V(x,a.y,a.z),V(nx,b.y,b.z),.043);
      h.beam(m.steel,V(x,b.y,b.z),V(nx,a.y,a.z),.038);
      h.sphere(m.dark,V(x,a.y,a.z),V(.12,.12,.12));
    }
  }
}
function buildSpine(group:T.Group,m:Materials){
  // Each pressure joint stays with its own bearing station as the flanges separate.
  const spans=[[-13.825,-3.57,-5.30],[-3.57,-1.05,-1.20],[-1.05,1.58,1.15],[1.58,3.56,4.35],[3.56,5.84,7.40],[5.84,7.39,10.50],[7.39,13.825,13.20]];
  const sections=spans.map(([start,end,shift])=>{
    const g=new T.Group();group.add(g);const h=new Hardware(g);
    h.cyl(m.carbon,V((start+end)*.5),.53,end-start,X,28);
    for(const a of [.4,2.6,4.15]){
      h.beam(m.copper,radial(a,.71,start),radial(a,.71,end),.059);
      h.beam(m.silver,radial(a+.17,.71,start),radial(a+.17,.71,end),.037);
    }
    for(const x of [start+.045,end-.045])h.cyl(m.steel,V(x),.63,.089,X,16);
    return {g,h,start,end,shift};
  });
  const at=(x:number)=>sections.find(b=>x<=b.end)??sections[sections.length-1];
  truss(at(-8).h,m,-13.65,-3.65,.76,8);truss(at(0).h,m,-.96,1.40,.69,3);
  truss(at(4).h,m,3.6,5.79,.76,3);truss(at(9).h,m,7.43,12.75,.76,5);
  for(const [x,r,l] of [[-12.35,.91,1.82],[-9.05,.83,.95],[-6.1,.79,1.5],[-2.3,1.08,2.45],[.22,.67,1.32],[2.65,1.01,1.90],[4.7,.82,1.4],[9.1,.78,1],[11.7,.90,1.6]]){
    const h=at(x).h;h.cyl(m.hull,V(x),r,l,X,32);
    for(const s of [-1,1]){h.cyl(m.dark,V(x+s*(l*.5-.10)),r+.045,.11,X,32);h.cyl(m.silver,V(x+s*(l*.5-.18)),r+.047,.045,X,32);}
  }
  // Foil tanks sit between the spine chords and independent protective cradles.
  for(const x of [-10.3,-7.2,-5.1,.05,4.75,9.25,11.2])for(const a of [0,TAU/3,TAU*2/3]){
    const h=at(x).h;const r=x===.05?.92:1.14, p=radial(a,r,x),s=x===.05?.50:.70;
    h.sphere(m.gold,p,V(s*1.18,s,s));h.cyl(m.dark,p,s+.012,.062,X,28);
    for(const side of [-1,1]){
      const tangent=V(0,-Math.sin(a)*side,Math.cos(a)*side);
      const railA=radial(a,r-s*.50,x-s*1.16).addScaledVector(tangent,.76*s);
      const railB=railA.clone().add(V(s*2.32,0,0));
      h.beam(m.steel,railA,railB,.055,8);
      h.beam(m.copper,railA,radial(a,r+s*.24,x-s*.73).addScaledVector(tangent,s*.74),.037);
    }
    for(const k of [-1,1]){
      h.beam(m.silver,radial(a,.75,x+k*(s+.2)),radial(a,r+s*.30,x+k*s*.72),.055);
      h.cyl(m.copper,V(x+k*s*1.1,p.y,p.z),s*.32,.10,X,12);
    }
  }
  for(const x of [-12.55,-9.55,5.46,10.45]){
    const h=at(x).h;
    for(let i=0;i<4;i++){
      const a=(i+.5)*TAU/4;h.box(m.hull,radial(a,1.09,x),V(.58,.14,1.13),qx(a),true);
      h.box(m.dark,radial(a,1.16,x+.19),V(.09,.035,.80),qx(a));
    }
  }
  for(const [x,l] of [[-11.85,1.95],[-8.90,1.12],[5.03,1.20],[10.61,1.47]]){
    const h=at(x).h;
    for(const a of [.82,2.28,4.02,5.48]){
      h.box(m.dark,radial(a,1.02,x),V(l,.12,.56),qx(a),true);
      for(let k=0;k<3;k++)h.box(k===1?m.hull:m.pale,radial(a,1.11,x+(k-1)*l*.30),V(l*.27,.093,.54),qx(a),true);
      h.box(m.orange,radial(a,1.165,x-l*.36),V(.06,.036,.43),qx(a));
    }
  }
  sections.forEach(b=>b.h.finish());
  mark(at(-11.96).g,'UEG–NAV',2.0,V(-11.96,.12,.914),Z,Y,'#343b3b');return sections;
}
function buildRing(group:T.Group,m:Materials,outer:boolean){
  const h=new Hardware(group),bays=outer?36:30,r=outer?11.50:7.18,hw=outer?.88:.67,th=outer?.69:.55,step=TAU/bays;
  const ro=r+th,ri=r-th;
  const profile=[[-hw+.17,ro],[hw-.19,ro],[hw,ro-.18],[hw,ri+.18],[hw-.19,ri],[-hw+.16,ri],[-hw,ri+.18],[-hw,ro-.18],[-hw+.17,ro]];
  const shell=wedge(profile,step*.942,4,true),skin=wedge([[-hw+.21,ro+.039],[hw-.25,ro+.039]],step*.80,4);
  const face=wedge([[hw+.036,r+.21],[hw+.036,r-.21]],step*.87,4),inner=wedge([[hw-.23,ri-.023],[-hw+.24,ri-.023]],step*.86,4);
  const lowerLip=wedge([[hw+.062,ri+.25],[hw+.062,ri+.17]],step*.94,4);
  const topLip=wedge([[hw+.055,r+.36],[hw+.055,r+.29]],step*.72,4);
  const gasket=wedge(profile,step*.068,2,true);
  // Continuous rails, pressure reserve, and the open central bearing all share the X axis.
  h.part(annulus(0,ri+.14,ro-.18,hw*1.85,bays*3),m.carbon);
  const bearing=outer?1.82:1.56,bore=outer?1.22:1.17;
  h.part(annulus(0,bore,bearing,hw*1.7,48),m.steel);
  h.part(annulus(hw*.87,bore,bearing+.09,.13,48),m.hull);
  h.part(annulus(-hw*.87,bore,bearing+.09,.13,48),m.hull);
  h.part(annulus(hw*.96,bore+.15,bore+.20,.039,48),outer?m.amber:m.cyan);
  for(let i=0;i<bays;i++){
    const a=i*step,q=qx(a),rim=outer?m.windows:m.ice;
    h.part(shell,(!outer&&i%5===1)?m.steel:m.hull,V(),unit,q);
    h.part(skin,i%6===1?m.carbon:i%6===4?m.steel:m.pale,V(),unit,q);
    h.part(gasket,m.steel,V(),unit,qx(a+step*.5));
    h.part(face,rim,V(),unit,q);h.part(inner,rim,V(),unit,q);h.part(lowerLip,m.silver,V(),unit,q);h.part(topLip,m.dark,V(),unit,q);
    for(const sign of [-1,1]){
      const t=a+sign*step*.44;
      h.box(m.pale,radial(t,r,hw+.06),V(.17,th*1.55,.10),qx(t),true);
      h.box(m.dark,radial(t,ro-.05),V(hw*1.80,.16,.13),qx(t));
      h.box(m.silver,radial(t,ri+.13),V(hw*1.9,.1,.09),qx(t));
    }
    h.box(m.dark,radial(a,ro+.065,-hw*.16),V(hw*.94,.12,outer?.78:.57),q,true);
    for(let k=0;k<5;k++)h.box(m.silver,radial(a+(k-2)*.009,ro+.139,-hw*.16),V(hw*.84,.052,.035),q);
    if(i%3===0){
      mark(group,(outer?'HAB ':'ARK ')+String(i+1).padStart(2,'0'),outer?.93:.73,radial(a,r+.46,hw+.013),X,radial(a,1),'#343a39');
      h.box(m.orange,radial(a+step*.30,ro+.05),V(hw*1.70,.07,.16),qx(a+step*.30));
      h.box(m.dark,radial(a,ro+.14,hw*.68),V(.25,.20,.27),q,true);
      h.sphere(i%2?m.red:outer?m.white:m.cyan,radial(a,ro+.28,hw*.68),V(.060,.072,.060));
      h.box(m.alert[Math.floor(6*i/bays)],radial(a+step*.13,r+.36,hw+.081),V(.027,.068,outer?.45:.31),qx(a+step*.13));
    }
    if(outer){
      const side=V(0,-Math.sin(a),Math.cos(a));
      // Alternating service hatches and avionics boxes break up the outer thermal cladding.
      if(i%3!==1){
        const p=radial(a,ro+.11,hw*.54).addScaledVector(side,-.38);
        h.box(m.steel,p,V(.49,.22,.51),q,true);
        h.box(i%4===0?m.gold:m.hull,p.clone().addScaledVector(radial(a,1),.13),V(.42,.10,.46),q,true);
        h.box(m.dark,p.clone().addScaledVector(radial(a,1),.184),V(.23,.024,.065),q);
      }else{
        for(let k=0;k<3;k++)h.cyl(k===1?m.copper:m.steel,radial(a,ro+.17,-.48+k*.18),.072,.80,side,10);
      }
      const stepLed=radial(a+step*.27,r-.38,hw+.063);
      h.box(m.black,stepLed,V(.07,.15,.32),q,true);
      h.box(i%6===0?m.red:m.amber,stepLed.clone().add(V(.046,0,0)),V(.025,.039,.135),q);
      // Narrow outboard rail carried on individual brackets, with maintenance spires.
      for(const x of [-hw-.11,hw+.14]){
        h.bar(m.silver,radial(a-step*.49,ro+.17,x),radial(a+step*.49,ro+.17,x),.041);
        h.beam(m.steel,radial(a,ro-.05,x*.89),radial(a,ro+.17,x),.031);
      }
      if(i%6===1){
        h.beam(m.steel,radial(a,ro+.1),radial(a,ro+.96),.050);
        h.beam(m.silver,radial(a,ro+.74),radial(a,ro+1.25),.023);
        h.sphere(m.red,radial(a,ro+1.25),V(.059,.059,.059));
      }
    }
  }
  const spokes=6;
  for(let i=0;i<spokes;i++){
    const a=i*TAU/spokes+.12,q=qx(a),rr=(t:number,x=0,side=0)=>radial(a,t,x).add(V(0,-Math.sin(a)*side,Math.cos(a)*side));
    const w=outer?.64:.44,start=bearing-.10,end=ri+.03,len=end-start,mid=(start+end)/2;
    h.box(m.carbon,rr(mid),V(hw*1.03,len,w*.79),q,true);
    for(const s of [-1,1]){
      h.beam(m.silver,rr(start+.02,-hw*.4,s*w*.63),rr(end,-hw*.4,s*w*.48),outer?.094:.066,8);
      h.beam(m.silver,rr(start+.06,hw*.40,s*w*.77),rr(end,hw*.40,s*w*.54),outer?.082:.06,8);
      h.bar(m.dark,rr(start+.11,hw*.65,s*w*.71),rr(end,hw*.65,s*w*.51),.064);
      for(let j=0;j<(outer?7:5);j++){
        const n=outer?7:5,p=start+j*len/n,e=p+len/n,sg=(j%2?1:-1)*s;
        h.beam(m.steel,rr(p,sg*hw*.42,s*w*.67),rr(e,-sg*hw*.42,s*w*.60),.055);
      }
    }
    for(let j=0;j<(outer?4:3);j++){
      const n=outer?4:3,p=start+(j+.51)*len/n;
      h.box(m.hull,rr(p,hw*.17),V(hw*.92,len/n*.72,w*1.06),q,true);
      h.box(m.dark,rr(p-.23,hw*.65),V(.05,.08,w*.79),q);
      h.box(m.steel,rr(p+.06,hw*.65,-w*.16),V(.035,len/n*.45,.12),q);
      for(const side of [-1,1])h.box(m.silver,rr(p+.02,hw*.42,side*w*.57),V(.14,len/n*.75,.06),q);
      h.box(outer?m.amber:m.cyan,rr(p-.21,hw*.68,w*.31),V(.044,.19,.056),q);
    }
    h.box(m.hull,rr(ri-.2),V(hw*1.36,.54,w*2),q,true);
    h.beam(m.silver,rr(ri-1.25,-hw*.2),rr(ri-.04,-hw*.2,-.85),.09);
    h.beam(m.silver,rr(ri-1.25,-hw*.2),rr(ri-.04,-hw*.2,.85),.09);
    if(outer){
      h.box(m.black,rr(ri-.17,hw+.07),V(.11,.31,.60),q);
      h.box(m.amber,rr(ri-.16,hw+.14),V(.045,.05,.38),q);
    }
  }
  h.finish();
  const pods:T.Group[]=[];
  if(outer)for(let i=0;i<6;i++){
    const pod=new T.Group(),ph=new Hardware(pod);
    ph.box(m.orange,V(),V(.32,.70,.33),undefined,true);ph.box(m.dark,V(.18,.02,0),V(.07,.40,.25),undefined,true);
    ph.box(m.cyan,V(.22,0,0),V(.027,.24,.15));ph.finish();group.add(pod);pods.push(pod);
  }
  return pods;
}
function buildDock(group:T.Group,m:Materials){
  const h=new Hardware(group);
  h.cyl(m.hull,V(),1.35,1.30,X,12);
  const ring=new T.TorusGeometry(.74,.075,8,32),beacons:T.Group[]=[];
  for(let i=0;i<4;i++){
    const a=i*TAU/4+.26,dir=radial(a,1),q=qx(a);
    h.cyl(m.carbon,radial(a,2.04),.65,2.58,dir,16);
    h.cyl(m.hull,radial(a,2.8),.73,1.17,dir,12);
    for(const r of [1.37,2.24,3.22,3.57]){
      h.cyl(m.steel,radial(a,r),.84,.16,dir,16);
      h.cyl(m.silver,radial(a,r+.11),.79,.068,dir,24);
    }
    h.cyl(m.black,radial(a,3.735),.665,.048,dir,32);
    const collarRot=new T.Quaternion().setFromUnitVectors(X,dir);
    h.part(annulus(0,.595,.80,.145,40),m.steel,radial(a,3.76),unit,collarRot);
    h.part(annulus(0,.53,.59,.050,32),m.silver,radial(a,3.768),unit,collarRot);
    h.cyl(m.carbon,radial(a,3.766),.495,.033,dir,12);
    for(let k=0;k<6;k++){
      const t=k*TAU/6,offset=V(Math.cos(t)*.695,-Math.sin(a)*Math.sin(t)*.695,Math.cos(a)*Math.sin(t)*.695);
      h.cyl(k%2?m.pale:m.copper,radial(a,3.855).add(offset),.076,.075,dir,8);
    }
    h.part(ring,m.amber,radial(a,3.847),unit,new T.Quaternion().setFromUnitVectors(Z,dir));
    for(let k=0;k<4;k++){
      const w=(k%2?1:-1)*.55,x=k<2?.56:-.56;
      const side=V(0,-Math.sin(a)*w,Math.cos(a)*w);
      h.beam(m.silver,radial(a,1.3,x).add(side),radial(a,3.34,x).add(side),.046);
    }
    const be=new T.Group();be.position.copy(radial(a,3.91));be.quaternion.setFromUnitVectors(Z,dir);
    const bh=new Hardware(be);for(let j=0;j<3;j++){
      const k=j*TAU/3;bh.box(j?m.white:m.red,V(.70*Math.cos(k),.70*Math.sin(k),0),V(.13,.11,.085));
    }bh.finish();group.add(be);beacons.push(be);
    for(let j=0;j<3;j++){
      const p=radial(a,1.65+j*.58,1.01);
      h.box((i+j)%3?m.hull:m.orange,p,V(.95,.50,.88),q,true);
      for(const s of [-1,1])h.box(m.dark,p.clone().add(radial(a,s*.16)),V(.99,.045,.90),q);
    }
  }
  h.finish();return beacons;
}
function buildCommand(group:T.Group,m:Materials){
  const h=new Hardware(group);
  h.cyl(m.carbon,V(-1.34),1.14,1.5,X,16);
  h.cyl(m.hull,V(-.69),1.49,1.28,X,8);
  // The octagonal pressure hull carries an external six-sided observation cupola.
  h.part(wedge([[-.74,1.41],[-.28,1.86],[.83,1.86],[1.11,1.62],[1.11,.40]],TAU,6),m.hull);
  for(const [x,r,d] of [[-1.76,1.18,.15],[-.79,1.49,.20],[-.49,1.68,.13],[.88,1.76,.13],[1.075,1.60,.09]]){
    h.cyl(m.steel,V(x),r,d,X,x<-.6?16:6);
  }
  for(let i=0;i<6;i++){
    const a=(i+.5)*TAU/6,q=qx(a);
    h.box(m.black,radial(a,1.623,.20),V(.66,.105,1.50),q,true);
    h.box(m.glass,radial(a,1.687,.21),V(.43,.041,1.34),q,true);
    h.box(m.cyan,radial(a,1.714,.37),V(.032,.017,1.03),q);
    h.box(m.alert[i],radial(a,1.714,-.031),V(.047,.018,.90),q);
    for(const j of [-1,0,1]){const p=radial(a,1.71,.20).add(V(0,-Math.sin(a)*j*.36,Math.cos(a)*j*.36));h.box(m.dark,p,V(.52,.048,.055),q);}
    h.box(m.pale,radial(a,1.70,-.27),V(.25,.24,1.67),q,true);
    h.box(m.silver,radial(a,1.70,.68),V(.16,.17,1.58),q,true);
    h.box(m.dark,radial(a,1.59,-.78),V(.41,.21,1.03),q,true);
    for(let k=0;k<6;k++){
      const p=radial(a,1.71,-.78).add(V(0,-Math.sin(a)*(k-2.5)*.14,Math.cos(a)*(k-2.5)*.14));h.box(m.silver,p,V(.35,.07,.038),q);
    }
  }
  const center=V(0,-.20,.18), lens=(x:number)=>V(x,center.y,center.z);
  h.cyl(m.dark,lens(1.20),1.08,.40,X,32);
  h.cyl(m.hull,lens(1.43),1.08,.24,X,12);
  h.cyl(m.black,lens(1.58),.91,.18,X,40);
  for(const [x,ri,ro,mat] of [[1.54,.91,1.00,m.silver],[1.665,.75,.88,m.steel],[1.70,.72,.75,m.copper],[1.733,.622,.70,m.silver],[1.76,.56,.62,m.black]] as const){
    h.part(annulus(0,ri,ro,.067,64),mat,lens(x));
  }
  for(let i=0;i<28;i++){
    const a=i*TAU/28,p=radial(a,.955,1.593).add(center);
    h.cyl(i%7===0?m.amber:m.dark,p,.042,.035,X,8);
  }
  for(let i=0;i<12;i++){
    const a=i*TAU/12;h.box(m.dark,radial(a,.80,1.70).add(center),V(.039,.104,.046),qx(a));
  }
  h.box(m.carbon,V(1.20,1.13,.04),V(.19,.38,1.32),undefined,true);
  h.box(m.red,V(1.31,1.16,.82),V(.05,.11,.095));
  mark(group,'MOSS  550W',1.23,V(1.31,1.14,.04),X,Y);
  mark(group,'CN–01',1.03,V(-.17,-.99,1.47),V(0,-.5,.866),X,'#17232b','#bcc4be');
  h.beam(m.steel,V(-1.35,1.10,0),V(-1.68,2.72,.16),.095);
  h.beam(m.silver,V(-1.68,2.72,.16),V(-1.77,3.12,.18),.027);
  h.box(m.carbon,V(-1.62,2.59,.15),V(.68,.24,.40),undefined,true);
  h.box(m.silver,V(-1.67,2.76,.15),V(.84,.045,.34));
  h.sphere(m.red,V(-1.78,3.15,.18),V(.074,.074,.074));
  const jets:T.Mesh[]=[];
  const jetMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{gain:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float gain;void main(){float core=1.-v.y;gl_FragColor=vec4(mix(vec3(.11,.44,1.),vec3(.72,1.25,1.65),core),gain*core*core);}'});
  const jetGeo=new T.ConeGeometry(.124,1,16,1,true);jetGeo.translate(0,.5,0);
  for(let i=0;i<4;i++){
    const a=.78+i*TAU/4,dir=radial(a,.90,-.43).normalize(),from=radial(a,1.21,-1.07),tip=from.clone().addScaledVector(dir,.64);
    h.beam(m.carbon,from,tip,.18,12);h.cyl(m.silver,tip,.19,.09,dir,16);
    h.cyl(m.black,tip.clone().addScaledVector(dir,.055),.145,.035,dir,16);
    const jet=new T.Mesh(jetGeo,jetMat);jet.position.copy(tip).addScaledVector(dir,.073);jet.quaternion.setFromUnitVectors(Y,dir);jet.renderOrder=4;group.add(jet);jets.push(jet);
  }
  h.finish();
  const lensMat=new T.ShaderMaterial({uniforms:{uTime:{value:0},alarm:{value:0}},vertexShader:`
    varying vec2 p;void main(){p=position.yz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:`
    varying vec2 p;uniform float uTime,alarm;
    void main(){float r=length(p)/.575;float pulse=.88+.12*sin(uTime*(2.2+alarm*8.));
    float iris=.5+.5*cos(atan(p.y,p.x+.00001)*68.+r*9.);
    float rings=.55+.45*cos(r*102.);float glow=exp(-r*r*8.5);
    vec3 col=vec3(.055,.004,.003)+vec3(.38,.009,.002)*(1.-smoothstep(.50,1.,r))*(.4+.6*iris);
    col+=vec3(.48,.010,.004)*rings*exp(-abs(r-.61)*14.)+vec3(2.75,.036,.009)*glow*pulse*(1.+alarm*.7);
    float reflection=exp(-abs(length((p-vec2(.016,-.015))*vec2(1.,1.17))-.449)*74.)*smoothstep(.05,.34,p.x-p.y);
    col+=vec3(.92,.10,.027)*exp(-r*r*63.)+vec3(.52,.33,.29)*exp(-length((p-vec2(.17,-.16))*vec2(1.,2.8))*27.);
    col+=vec3(.18,.105,.108)*reflection+vec3(.11,.019,.021)*exp(-abs(r-.86)*32.);
    gl_FragColor=vec4(col,1.);}
  `});
  const disc=new T.SphereGeometry(1,56,28);disc.scale(.16,.575,.575);
  const eye=new T.Mesh(disc,lensMat);eye.position.copy(lens(1.74));group.add(eye);return {lensMat,jets,jetMat};
}
function buildSolar(root:T.Group,m:Materials){
  const wings:{g:T.Group,dir:T.Vector3}[]=[],carriers:{g:T.Group,x:number,shift:number}[]=[];
  for(const [i,x] of [-10.20,-6.88,8.96,12.02].entries()){
    const carrier=new T.Group();carrier.position.x=x;root.add(carrier);carriers.push({g:carrier,x,shift:i<2?-5.30:13.20});
    const hub=new Hardware(carrier);
    hub.cyl(m.steel,V(),1.13,.64,X,20);hub.cyl(m.copper,V(.22),1.15,.10,X,20);hub.finish();
    for(const sign of [-1,1]){
      const wing=new T.Group(),h=new Hardware(wing),ang=(i>=2?-.31:-.14)+(i%2)*.06;
      const dir=V(0,Math.sin(ang)*sign,Math.cos(ang)*sign);
      const side=V(.86,-.50*Math.cos(ang),.50*Math.sin(ang)).normalize();
      const normal=dir.clone().cross(side).normalize();const rot=axes(side,normal,dir);
      const p=(r:number,w=0,z=0)=>dir.clone().multiplyScalar(r).addScaledVector(side,w).addScaledVector(normal,z);
      const end=i<2?14.55:12.7,start=i<2?3.04:3.83;
      h.beam(m.steel,p(.82),p(2.18),.23,12);h.cyl(m.copper,p(1.66),.36,.32,dir,16);
      h.beam(m.copper,p(1.80),p(end+.18),.089,8);
      for(const w of [-.19,.19])h.beam(m.silver,p(2.04,w),p(end,w),.040);
      for(let j=0;j<7;j++){
        const l=(end-start)/7,r=start+(j+.5)*l;
        for(const s of [-1,1]){
          h.box(m.dark,p(r,s*.78),V(1.21,.088,l-.071),rot);
          h.box(m.solar,p(r,s*.78),V(1.155,.137,l-.13),rot);
          h.beam(m.copper,p(r-l*.47,s*1.38),p(r+l*.47,s*1.38),.026);
          h.bar(m.silver,p(r-l*.47,s*.18),p(r-l*.47,s*1.39),.048);
          if((j+i)%3===0)h.beam(m.steel,p(r-l*.5,0,-.20),p(r+l*.43,s*1.24,-.13),.028);
        }
        h.beam(m.steel,p(r-l*.49,-.19),p(r+l*.49,.19),.036);
      }
      h.bar(m.silver,p(end,-1.42),p(end,1.42),.07);h.sphere(sign>0?m.red:m.amber,p(end,1.43),V(.075,.075,.075));
      h.finish();carrier.add(wing);wings.push({g:wing,dir});
    }
  }
  return {wings,carriers};
}
function buildRadiators(g:T.Group,m:Materials){
  const h=new Hardware(g);h.cyl(m.carbon,V(),1.42,1.65,X,20);
  for(let i=0;i<6;i++){
    const a=(i+.25)*TAU/6,q=qx(a),dir=radial(a,1),tip=5.08+(i%2)*.35;
    h.beam(m.steel,radial(a,1.04),radial(a,tip+.23),.115);
    for(const x of [-.87,.87])h.beam(m.copper,radial(a,1.56,x),radial(a,tip,x),.058);
    h.box(m.dark,radial(a,(tip+1.84)/2),V(1.83,tip-1.84,.18),q,true);
    for(let j=0;j<16;j++){
      const r=1.93+j*(tip-2.0)/15;
      h.box(j<5?m.molten:j<11?m.moltenMid:m.moltenTip,radial(a,r),V(1.58,.095,.202),q);
      if(j%4===0)h.box(m.steel,radial(a,r+.05),V(1.79,.047,.228),q);
    }
    h.cyl(m.silver,radial(a,1.58),.29,.40,dir,12);
    h.bar(m.silver,radial(a,tip+.02,-.91),radial(a,tip+.02,.91),.085);
  }h.finish();
}
function buildEngines(g:T.Group,m:Materials){
  const h=new Hardware(g),plumes:T.Mesh[]=[];
  h.cyl(m.steel,V(.24),1.48,1.28,X,20);
  h.cyl(m.hull,V(-.17),1.61,.30,X,16);
  const profile=[[-2.44,.63],[-2.28,.60],[-1.84,.45],[-1.61,.33],[-1.40,.34],[-1.20,.47],[-.65,.43],[-.37,.33],[-.37,.17],[-1.65,.25],[-2.37,.53],[-2.44,.53],[-2.44,.63]];
  const bell=wedge(profile,TAU,30),lip=annulus(-2.40,.53,.655,.095,30);
  const flameMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{gain:{value:.19},time:{value:0}},
    vertexShader:`varying vec2 v;varying vec3 norm,eye;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;norm=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 v;varying vec3 norm,eye;uniform float gain,time;
      void main(){float k=smoothstep(0.,.99,v.y),chord=pow(max(abs(dot(normalize(norm),normalize(eye))),1.e-5),1.18);
      float cell=cos((1.-v.y)*23.+.70*sin(v.x*6.283)-time*.54);
      float emission=(.62+.34*cell*cell)*(.93+.07*sin(v.x*31.4+v.y*20.-time*7.));
      vec3 col=mix(vec3(.029,.24,.82),vec3(.85,1.63,2.32),k*k);
      gl_FragColor=vec4(col,(.08+.92*chord)*k*gain*emission);}`});
  for(const y of [-.83,.83])for(let j=0;j<3;j++){
    const a=j*TAU/3+(y>0?0:Math.PI),p=V(0,y+.63*Math.cos(a),.72*Math.sin(a));
    h.part(bell,m.steel,p);h.part(lip,m.silver,p);
    for(const [x,r] of [[-1.0,.47],[-1.3,.48],[-1.6,.375],[-1.84,.455],[-2.13,.551]]){
      h.part(annulus(x,r-.08,r+.035,.058,24),m.copper,p);
    }
    h.cyl(m.nozzle,p.clone().add(V(-1.89)),.34,.08,X,24);
    for(let k=0;k<7;k++){
      const t=k*TAU/7;h.beam(m.dark,radial(t,.33,-1.55).add(p),radial(t,.62,-2.35).add(p),.037);
    }
    const flame=new T.Mesh(new T.ConeGeometry(.41,1,24,1,true),flameMat);
    const geo=flame.geometry;geo.rotateZ(Math.PI/2);geo.translate(-.5,0,0);
    const uv=geo.getAttribute('uv');for(let k=0;k<uv.count;k++)uv.setY(k,1-uv.getY(k));
    flame.position.copy(p).add(V(-2.36));flame.renderOrder=4;g.add(flame);plumes.push(flame);
  }
  h.finish();return {flameMat,plumes};
}

export interface Station {
  root:T.Group; parts:Record<string,T.Group>; anchors:(key:string,out:T.Vector3)=>T.Vector3;
  update:(time:number,explode:number,flare:boolean,ign:number,alarm:number)=>void;
}
export function buildStation(m:Materials):Station{
  const root=new T.Group(),parts:Record<string,T.Group>={};
  root.userData={registry:'UEGC-ISS',fullLengthMetres:2500,physicalModelScale:1/1000};
  const centers:Record<string,number>={spine:0,outer:-2.35,inner:2.62,command:15.22,dock:6.58,solar:0,radiator:-13.24,engines:-14.60};
  for(const [k,x] of Object.entries(centers)){const g=new T.Group();g.name=k;g.position.x=x;root.add(g);parts[k]=g;}
  const spineSections=buildSpine(parts.spine,m);
  const pods=buildRing(parts.outer,m,true);buildRing(parts.inner,m,false);
  const {lensMat:eye,jets,jetMat}=buildCommand(parts.command,m);const beacons=buildDock(parts.dock,m);const {wings,carriers}=buildSolar(parts.solar,m);buildRadiators(parts.radiator,m);
  const {plumes,flameMat}=buildEngines(parts.engines,m);
  const gm=new T.LineBasicMaterial({color:0xe0a273,transparent:true,opacity:0,depthWrite:false});
  function guideLine(parent:T.Object3D,a:T.Vector3,b:T.Vector3,dash=.32,gap=.21){
    const coords:number[]=[],dif=b.clone().sub(a),l=dif.length(),dir=dif.normalize();
    for(let d=0;d<l;d+=dash+gap){coords.push(...a.clone().addScaledVector(dir,d).toArray(),...a.clone().addScaledVector(dir,Math.min(l,d+dash)).toArray());}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    const line=new T.LineSegments(geo,gm);parent.add(line);return line;
  }
  const guides=[guideLine(root,V(-33,0,0),V(34,0,0))];
  carriers.forEach(({g},i)=>{const dir=wings[i*2].dir;guides.push(guideLine(g,dir.clone().multiplyScalar(-21),dir.clone().multiplyScalar(21),.21,.23));});
  const pointers:Record<string,T.Vector3>={command:V(1.79,-.65,.51),outer:radial(.79,11.65,.90),inner:radial(.86,7.25,.69),spine:V(-4.95,1.39,.25),dock:radial(1.83,3.67),solar:V(-10.2,1.18,-10.2),radiator:radial(.30,4.62),engines:V(-2.13,.81,.63)};
  const displacement:Record<string,number>={command:16.1,outer:-1.20,inner:4.35,spine:0,dock:10.50,solar:0,radiator:-9.05,engines:-15.65};
  const anchors=(key:string,out:T.Vector3)=>{
    if(key==='solar')return wings[0].g.localToWorld(out.copy(wings[0].dir).multiplyScalar(10.8));
    if(key==='spine')return spineSections[0].g.localToWorld(out.copy(pointers.spine));
    // Ring guide pins indicate an azimuth on the bearing, independent of the rotating individual bays.
    if(key==='outer'||key==='inner')return root.localToWorld(out.copy(pointers[key]).add(parts[key].position));
    return parts[key].localToWorld(out.copy(pointers[key]));
  };
  return {root,parts,anchors,update(t,e,flare,ign,alarm){
    for(const k of Object.keys(parts))parts[k].position.x=centers[k]+displacement[k]*e;
    parts.outer.rotation.x=.062+t*.032;parts.inner.rotation.x=-.20-t*.051;
    pods.forEach((p,i)=>{const a=i*TAU/6+.12,r=2.3+(9.9-2.3)*(.5-.5*Math.cos(t*.40+i*1.93));p.position.copy(radial(a,r,.72));p.quaternion.copy(qx(a));});
    beacons.forEach((b,i)=>{const dir=radial(i*TAU/4+.26,1);b.quaternion.setFromUnitVectors(Z,dir).multiply(new T.Quaternion().setFromAxisAngle(Z,t*.45+i));});
    spineSections.forEach(({g,shift})=>{g.position.x=shift*e;});carriers.forEach(({g,x,shift})=>{g.position.x=x+shift*e;});
    wings.forEach(({g,dir})=>{g.position.y=dir.y*5.7*e;g.position.z=dir.z*5.7*e;});
    eye.uniforms.uTime.value=t;eye.uniforms.alarm.value=Math.max(flare?.42:0,alarm);
    m.red.emissiveIntensity=.65+3.3*Math.pow(Math.max(0,Math.cos(t*(flare?3.8:2.1))),16)+alarm*2;
    m.molten.emissiveIntensity=(flare?1.93:.73)+.19*Math.sin(t*.6)+ign*1.4;
    m.moltenMid.emissiveIntensity=m.molten.emissiveIntensity*.87;m.moltenTip.emissiveIntensity=m.molten.emissiveIntensity*.73;
    m.alert.forEach((lamp,i)=>{const sweep=Math.pow(Math.max(0,Math.cos(t*2.86-i*TAU/6)),6);lamp.emissiveIntensity=.025+(flare?4.3:alarm*3.2)*sweep;});
    jetMat.uniforms.gain.value=ign*.92;for(const jet of jets){jet.visible=ign>.015;jet.scale.y=.05+ign*2.1;}
    m.nozzle.emissiveIntensity=1.2+ign*5.0;flameMat.uniforms.gain.value=.17+ign*.72;flameMat.uniforms.time.value=t;
    for(const p of plumes){p.scale.x=1.15+ign*5.2;p.scale.y=p.scale.z=1+ign*.18;}
    for(const guide of guides)guide.visible=e>.015;gm.opacity=e*.67;
  }};
}

// Each transport is a common set of instanced, oriented parts. Their periodic paths meet with C1 continuity.
export function makeTraffic(m:Materials){
  const root=new T.Group(),N=16,rand=randomSequence(702);
  const tracks:T.CurvePath<T.Vector3>[]=[],phases:number[]=[];
  for(let i=0;i<N;i++){
    const ang=i*TAU/N+.24,dir=radial(ang,1),tan=radial(ang+Math.PI/2,1);
    const ctr=i<8?V(6.64+(i%2)*.31,0,0):V(-3+i%3*2,0,0);
    const rad=i<8?9.55:17.2+i%3,amp=i<8?4.47:1.6;
    const f=(a:number)=>ctr.clone().addScaledVector(dir,rad+amp*Math.cos(a)).addScaledVector(tan,(i<8?2.3:5.0)*Math.sin(a)).add(V((i<8?.60:4.3)*Math.sin(a+.45),0,0));
    const deriv=(a:number)=>dir.clone().multiplyScalar(-amp*Math.sin(a)).addScaledVector(tan,(i<8?2.3:5.0)*Math.cos(a)).add(V((i<8?.60:4.3)*Math.cos(a+.45),0,0));
    const track=new T.CurvePath<T.Vector3>();
    for(let j=0;j<4;j++){const a=j*Math.PI/2,b=a+Math.PI/2,d=.55228475;track.add(new T.CubicBezierCurve3(f(a),f(a).addScaledVector(deriv(a),d),f(b).addScaledVector(deriv(b),-d),f(b)));}
    tracks.push(track);phases.push(rand());
  }
  const bits:{obj:T.InstancedMesh,local:T.Matrix4,role:string}[]=[];
  function add(g:T.BufferGeometry,mat:T.Material,p:T.Vector3,s:T.Vector3,role='',q=new T.Quaternion()){
    const obj=new T.InstancedMesh(g,mat,N);obj.frustumCulled=false;root.add(obj);bits.push({obj,local:new T.Matrix4().compose(p,q,s),role});
  }
  add(bevelGeo,m.hull,V(),V(.32,.26,.71));
  add(bevelGeo,m.glass,V(0,.102,.17),V(.21,.15,.24));
  add(bevelGeo,m.steel,V(0,-.07,-.22),V(.67,.13,.36));
  add(bevelGeo,m.gold,V(0,.065,-.23),V(.36,.26,.32),'tug');
  for(const s of [-1,1]){
    add(cylinderGeo(8),m.carbon,V(s*.22,-.045,-.18),V(.082,.34,.082),'',qx(Math.PI/2));
    add(bevelGeo,m.nozzle,V(s*.22,-.045,-.36),V(.092,.085,.082));
    add(bevelGeo,m.cyan,V(s*.22,-.045,-.42),V(.048,.048,.12),'puff');
    add(bevelGeo,s>0?m.red:m.amber,V(s*.32,-.015,-.12),V(.04,.038,.057),'strobe');
  }
  const pos=V(),dir=V(),q=new T.Quaternion(),wm=new T.Matrix4(),tmp=new T.Matrix4(),v=V();
  return {root,update(t:number,e:number){
    root.visible=e<.7;
    for(let i=0;i<N;i++){
      const u=((phases[i]+t*(i<8?.016:.009))%1+1)%1;
      tracks[i].getPoint(u,pos);tracks[i].getTangent(u,dir).normalize();
      q.setFromUnitVectors(Z,dir);const scale=(i%4===0?1.38:.96)*(1-.48*e);
      wm.compose(pos,q,v.setScalar(scale));
      for(const bit of bits){
        tmp.multiplyMatrices(wm,bit.local);
        if(bit.role==='puff')tmp.scale(v.set(1,1,.5+.5*Math.max(0,Math.sin(t*3+i))));
        if(bit.role==='strobe'&&Math.cos(t*3.1+i)<0)tmp.scale(v.setScalar(.35));
        if(bit.role==='tug'&&i%3!==0)tmp.scale(v.setScalar(.01));
        bit.obj.setMatrixAt(i,tmp);
      }
    }
    for(const bit of bits)bit.obj.instanceMatrix.needsUpdate=true;
  }};
}
