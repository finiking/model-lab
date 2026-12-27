import {T,TAU,v,group,mesh,rod,ring,round,ball,box,rand,oriented,mat,unlit,clamp} from './common';
import {heightAt,seaRadius} from './planet-geo';
const rnd=rand(65);
export function railway(world){
 const orbit=group(world);orbit.rotation.z=.045;
 const railMetal=mat('#af8f71',.65,.42),wood=mat('#79503a'),prussian=mat('#214e52',.48,.39),red=mat('#9c392c',.45,.4),gold=mat('#d8a65b',.70,.31),black=mat('#26312e',.46,.48),lit=mat('#ffdc88',.15,.30,{emissive:'#ffab4b',emissiveIntensity:1.35});
 const r=1.715;for(const offset of [-.036,.036]){const g=ring(orbit,r+offset,.009,railMetal,200);g.rotation.x=Math.PI/2;}
 const ties=[],posts=[];
 for(let i=0;i<156;i++){const a=i*TAU/156;const n=v(Math.sin(a),0,Math.cos(a)),q=new T.Quaternion().setFromAxisAngle(v(0,1,0),a);
 ties.push({p:n.clone().multiplyScalar(r),q,s:v(.021,.017,.112)});
 if(i%4===0){const h=heightAt(n),floor=seaRadius+Math.max(h,-.04),l=r-floor;posts.push({p:n.clone().multiplyScalar(r-l*.5),q,s:v(.022,.038,Math.max(l,.02))});}}
 oriented(orbit,new T.BoxGeometry(1,1,1),wood,ties);oriented(orbit,new T.BoxGeometry(1,1,1),railMetal,posts);
 const cars=[],wheels=[];for(let j=0;j<4;j++){
 const g=group(orbit);g.scale.setScalar(1.37);cars.push(g);
 box(g,.19,.030,.095,black,0,.033,0);
 for(const x of [-.064,.067])for(const z of [-.055,.055]){const wh=mesh(g,new T.CylinderGeometry(.029,.029,.014,12),black,x,.033,z);wh.rotation.x=Math.PI/2;wheels.push(wh); }
 if(j===0){
 const boiler=mesh(g,new T.CylinderGeometry(.043,.043,.135,16),prussian,.025,.084,0);boiler.rotation.z=Math.PI/2;
 box(g,.072,.104,.088,red,-.080,.108,0);box(g,.093,.019,.11,gold,-.078,.168,0);
 for(const z of [-.046,.046])box(g,.048,.043,.005,lit,-.076,.127,z);
 mesh(g,new T.CylinderGeometry(.018,.012,.067,10),black,.068,.141,0);round(g,.020,lit,.103,.09,0,[.42,1,1]);
 }else{box(g,.161,.090,.092,j===3?prussian:red,0,.087,0);box(g,.180,.018,.112,gold,0,.141,0);for(let k=-1;k<=1;k++)for(const z of [-.048,.048])box(g,.031,.038,.003,lit,k*.05,.099,z);}
 }
 const smoke=oriented(orbit,new T.IcosahedronGeometry(1,1),mat('#ddd5b8',0,.9),Array.from({length:12},()=>({p:v(),s:v(.025,.025,.025)})));
 const dummy=new T.Object3D();
 return {update(angle,t){cars.forEach((c,i)=>{const a=angle-i*.167,n=v(Math.sin(a),0,Math.cos(a)),tang=v(Math.cos(a),0,-Math.sin(a));
 c.position.copy(n).multiplyScalar(r);c.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(tang,v(0,1,0),n));});
 for(let i=0;i<12;i++){const q=(t*1.15+i/12)%1,a=angle-.23*q+.052;
 dummy.position.set(Math.sin(a)*r,.23+q*.25,Math.cos(a)*r+.015*Math.sin(q*14+t));dummy.scale.setScalar((.011+.036*q)*(1-q*q));dummy.updateMatrix();smoke.setMatrixAt(i,dummy.matrix);}smoke.instanceMatrix.needsUpdate=true;
 }};
}
export function settlements(world){
 const roof=mat('#ae5540',.13,.70),wall=mat('#ecdbaf',.13,.8),dark=mat('#2d4c48',.3,.62),gold=mat('#be9149',.55,.4);
 const lights=mat('#ffdd81',0,.6,{emissive:'#ffc56b',emissiveIntensity:.3});
 let built=0;for(let i=0;i<2000&&built<40;i++){
 const a=rnd()*TAU,y=-.64+rnd()*1.28,n=v(Math.cos(a)*Math.sqrt(1-y*y),y,Math.sin(a)*Math.sqrt(1-y*y)),h=heightAt(n);
 if(h<.045||h>.15||Math.abs(y)<.14)continue;built++;
 const g=group(world);g.position.copy(n).multiplyScalar(seaRadius+h-.009);g.quaternion.setFromUnitVectors(v(0,1,0),n);
 if(built%11===0){
 mesh(g,new T.CylinderGeometry(.030,.053,.19,8),wall,0,.091,0);
 mesh(g,new T.CylinderGeometry(.037,.038,.041,8),lights,0,.205,0);mesh(g,new T.ConeGeometry(.053,.054,8),redRoof(),0,.248,0);
 }else{const s=.036+rnd()*.032;
 box(g,s*1.3,s,s,wall,0,s*.48,0);const r=mesh(g,new T.ConeGeometry(s*1.08,s*.66,4),roof,0,s*1.30,0);r.rotation.y=Math.PI/4;r.scale.z=.82;
 box(g,s*.39,s*.47,.004,lights,0,s*.53,s*.505);}
 }
 function redRoof(){return roof;}
 return lights;
}
export function clouds(world){
 const items=[];for(let i=0;i<13;i++){const a=i*TAU/13+.15,y=.16+.74*Math.sin(i*1.63),c=v(Math.cos(a)*Math.sqrt(1-y*y),y,Math.sin(a)*Math.sqrt(1-y*y)).normalize().multiplyScalar(2.01);
 if(!Number.isFinite(c.x))continue;
 for(let j=-2;j<=2;j++){const t=j*.060;items.push({p:c.clone().add(v(Math.sin(a)*t,(1-Math.abs(j)/3)*.021,-Math.cos(a)*t)),s:v(.060+.029*(2-Math.abs(j)),.041+.019*(2-Math.abs(j)),.065)});}}
 const g=group(world);oriented(g,new T.IcosahedronGeometry(1,1),mat('#efebd3',0,.90,{flatShading:true}),items);return g;
}
export const oceanVertex='uniform float t,ice,night,age;uniform vec3 impact;attribute float shore; varying vec3 n;varying float foam,crest;void main(){n=normalize(position);float arc=acos(clamp(dot(n,impact),-.99999,.99999));float ringWave=age<0.?0.:exp(-pow((arc-age*.90)/.115,2.))*(1.-smoothstep(2.7,4.2,age));float wave=sin(n.x*40.+t*1.7+n.z*5.)*.003+sin(n.z*51.+t*1.3-n.y*11.)*.002;crest=ringWave;foam=1.-smoothstep(.006,.068,abs(shore+.014));gl_Position=projectionMatrix*modelViewMatrix*vec4(n*(1.60+wave*(1.-ice)+ringWave*.082+ice*.008),1.);}';
export const oceanFrag='uniform float t,ice,night;varying vec3 n; varying float foam,crest;void main(){vec3 N=normalize(n);float l=dot(N,normalize(vec3(-.38,.72,.57)));float bands=sin(N.x*124.+N.z*44.+sin(N.y*61.+t)*1.2+t*2.);float shoal=foam*(.65+.35*sin(t*2.+N.y*35.));vec3 water=mix(vec3(.007,.10,.15),vec3(.055,.41,.37),clamp(.44+l*.48+shoal*.5,0.,1.));water+=vec3(.32,.46,.35)*shoal*(.72+.28*bands);water+=vec3(.033,.058,.05)*pow(max(bands,0.),11.);vec3 iceColor=mix(vec3(.31,.56,.65),vec3(.81,.93,.87),clamp(.56+.4*l+.13*sin(dot(floor(N*45.),vec3(7.,5.,9.))),0.,1.));vec3 c=mix(water,iceColor,ice);c*=mix(vec3(1.),vec3(.16,.27,.44),night);c+=vec3(.56,.92,.78)*crest;c+=vec3(.02,.28,.29)*night*shoal;gl_FragColor=vec4(c,1.); }';
export function polar(world,sign){
 const g=new T.BufferGeometry(),p=[],uv=[],idx=[];for(let i=0;i<=180;i++){const a=i*TAU/180;for(let j=0;j<2;j++){p.push(Math.cos(a),j,Math.sin(a));uv.push(i/180,j);}
 if(i<180){let o=i*2;idx.push(o,o+2,o+1,o+1,o+2,o+3);}}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
 const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},on:{value:0},hem:{value:sign}},vertexShader:'uniform float t,hem;varying vec2 u;void main(){u=uv;float a=uv.x*6.2832;float r=.87+.11*sin(3.*a+t*.46)+.07*cos(7.*a-t*.39)+uv.y*.16;float lift=.25+.18*sin(a*5.+t*.7)+.1*cos(a*11.);vec3 p=vec3(position.x*r,(1.56+uv.y*(.15+lift))*hem,position.z*r);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'uniform float t,on;varying vec2 u;void main(){float lines=.51+.49*pow(.5+.5*sin(u.x*554.+3.*sin(u.x*83.-t)),2.);float glow=sin(3.14159*pow(u.y,.72));vec3 c=mix(vec3(.09,1.,.58),vec3(.58,.29,1.),u.y);gl_FragColor=vec4(c,on*glow*lines*.87);}'});
 const o=mesh(world,g,m);o.renderOrder=3;return m.uniforms;
}
