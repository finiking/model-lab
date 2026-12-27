import {T,TAU,v,rand,mat,unlit,mesh,group,oriented,ball,round,rod,ring,canvasTexture,clamp} from './common';
const random=rand(933);
const brass=mat('#ba8942',.86,.33),edge=mat('#e3bb72',.88,.23),patina=mat('#50675a',.81,.34),ebony=mat('#163331',.61,.30);
function lathe(parent,profile,material){return mesh(parent,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),100),material);}
function inscription(){
 return canvasTexture(4096,128,(c,w,h)=>{const grad=c.createLinearGradient(0,0,0,h);[['#553d25',0],['#ad8750',.10],['#d4ae69',.35],['#96713e',.83],['#523820',1]].forEach(([col,y])=>grad.addColorStop(y,col));c.fillStyle=grad;c.fillRect(0,0,w,h);
 for(let j=0;j<500;j++){c.fillStyle=j%2?'#ead18b19':'#3a2e2317';c.fillRect(0,random()*h,w,.5);}
 c.strokeStyle='#4e3b23';c.lineWidth=2;c.beginPath();
 for(let i=0;i<360;i++){let x=i*w/360;c.moveTo(x,5);c.lineTo(x,i%10===0?43:i%5===0?31:18);c.moveTo(x,h-8);c.lineTo(x,h-(i%5===0?23:14));}c.stroke();
 c.textAlign='center';c.textBaseline='middle';c.font='bold 36px Georgia';c.fillStyle='#3a3323';for(let i=0;i<36;i++)c.fillText(i%9===0?['N','E','S','W'][i/9]:String(i*10),i*w/36+5,74);
 });
}
const bandMap=inscription();
export function instrument(scene){
 const holder=group(scene),bands=group(holder),base=group(holder);
 lathe(base,[[0,-3.19],[1.86,-3.19],[1.95,-3.12],[1.94,-3.04],[1.78,-3],[1.70,-2.96],[1.61,-2.89],[1.47,-2.83],[.81,-2.78],[.55,-2.70],[.42,-2.48],[.44,-2.39],[.32,-2.31],[0,-2.31]],ebony);
 for(const [y,r] of [[-3.09,1.946],[-2.999,1.78],[-2.84,1.5],[-2.6,.465]]){
 const rr=ring(base,r,.026,edge);rr.rotation.x=Math.PI/2;rr.position.y=y;}
 lathe(base,[[1.58,-2.925],[1.74,-2.955],[1.77,-2.985]],brass);
 const brassText=new T.MeshStandardMaterial({map:bandMap,metalness:.58,roughness:.38,side:T.DoubleSide});
 function band(parent,r,width,rotation){
 const g=group(parent);g.rotation.set(...rotation);
 mesh(g,new T.CylinderGeometry(r,r,width,180,1,true),brassText);
 for(const sign of [-1,1]){const rr=ring(g,r,.019,edge);rr.rotation.x=Math.PI/2;rr.position.y=sign*width*.5;}
 return g;}
 const horizontal=band(bands,2.68,.144,[.18,0,-.10]);
 const meridian=band(bands,2.54,.115,[.12,.22,1.07]);
 const inner=ring(bands,2.37,.019,patina);inner.rotation.set(.22,-.45,-.26);
 for(const side of [-1,1]){
 const mount=group(holder);mount.position.set(side*2.64,-.14,0);
 rod(mount,v(0,-.21,0),v(0,.12,0),.103,brass,20);
 round(mount,.132,edge,0,0,0,[1,.72,1]);
 const pts=[v(side*2.64,-.20,0),v(side*2.59,-.82,0),v(side*2.14,-1.63,0),v(side*1.22,-2.34,0),v(side*.29,-2.65,0)];
 const c=new T.CatmullRomCurve3(pts);
 mesh(holder,new T.TubeGeometry(c,56,.068,10,false),brass);
 }
 for(let i=0;i<3;i++){const a=i*TAU/3+.2;round(base,.17,brass,1.42*Math.sin(a),-3.20,1.42*Math.cos(a),[1,.5,1]);}
 const glass=mesh(holder,new T.SphereGeometry(2.30,100,52),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:'varying vec3 n,vv;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);vv=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n,vv;void main(){vec3 N=normalize(n);float f=pow(1.-abs(dot(N,normalize(vv))),3.4);float strip=pow(max(0.,dot(N,normalize(vec3(-.50,.75,.46)))),110.);gl_FragColor=vec4(mix(vec3(.29,.59,.52),vec3(.98,.91,.72),strip),f*.41+strip*.13); }'}));glass.renderOrder=6;
 return {horizontal,meridian};
}
export function heightAt(n){
 const x=n.x,y=n.y,z=n.z;
 const f=.53*Math.sin(3.7*x+1.4*z+.66)*Math.cos(3.5*z-2.3*y)+.29*Math.sin(6.2*y-3.9*x+1.8*z)+.15*Math.cos(10*z+6*y+4*x)+.09*Math.sin(17*x-8*z+2*y);
 const ridge=(cx,cy,cz,width,peak)=>{const d=Math.hypot(x-cx,y-cy,z-cz);return peak*Math.pow(Math.max(0,1-d/width),1.46);};
 const alpine=ridge(.55,.59,.59,.44,.40)+ridge(.32,.73,.60,.31,.33)+ridge(.07,.73,.68,.25,.28)+ridge(-.73,-.51,-.44,.38,.35);
 const val=(f-.04)*.38+alpine;
 return val>0?val*(.26+.74*clamp(Math.abs(y)*5,0,1)) : val;
}
export const seaRadius=1.60;
export function biomes(world){
 const geo=new T.IcosahedronGeometry(seaRadius,32),pos=geo.attributes.position,col=[],norms=[],heights=[];
 const white=new T.Color('#f1edcc');
 for(let i=0;i<pos.count;i+=3){
 let avg=0;const dirs=[];for(let k=0;k<3;k++){const n=v().fromBufferAttribute(pos,i+k).normalize(),h=heightAt(n);dirs.push(n);avg+=h/3;norms.push(n.x,n.y,n.z);heights.push(h);pos.setXYZ(i+k,n.x*(seaRadius+h),n.y*(seaRadius+h),n.z*(seaRadius+h));}
 const n=dirs[0];let tone=avg<-.005?'#457d58':avg<.023?'#d1bd78':avg<.072?'#8fa756':avg<.14?'#557d46':avg<.192?'#64714f':avg<.249?'#847d6d':avg<.285?'#bdbca8':'#f3f0de';
 const c=new T.Color(tone);if(Math.abs(n.y)>.83 && avg>.05)c.lerp(white,clamp((Math.abs(n.y)-.83)*6,0,.85));
 c.multiplyScalar(.92+random()*.13);for(let j=0;j<3;j++)col.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();
 const terrain=mesh(world,geo,mat('white',.02,.91,{vertexColors:true,flatShading:true}));
 return {terrain,norms,heights};
}
const axis=v(0,1,0);
export function forests(world){
 const log=[],crown=[],upper=[],flowers=[],sites=[];let tries=0;
 while(sites.length<380 && tries++<14000){
 const y=2*random()-1,phi=random()*TAU,xy=Math.sqrt(1-y*y),n=v(xy*Math.cos(phi),y,xy*Math.sin(phi)),h=heightAt(n);
 if(h<.05||h>.245||Math.abs(n.y)<.13||Math.abs(n.y)>.89)continue;
 sites.push({n,h,size:.042+.067*random(),seed:random()});}
 for(const {n,h,size,seed} of sites){
 const q=new T.Quaternion().setFromUnitVectors(axis,n);const at=off=>n.clone().multiplyScalar(seaRadius+h+off);
 log.push({p:at(size*.29),q,s:v(size*.13,size*.66,size*.13),c:'#705837'});
 crown.push({p:at(size*.75),q,s:v(size*.66,size*1.4,size*.66),c:seed>.73?'#75a45e':seed>.40?'#326e55':'#215b4b'});
 upper.push({p:at(size*1.25),q,s:v(size*.47,size*1.12,size*.47),c:seed>.73?'#aac777':'#56986d'});
 flowers.push({p:at(size*.33),q,s:v(size*.36,size*.30,size*.36),c:seed>.56?'#f9b77e':'#f5d683'});
 }
 const meshes=[oriented(world,new T.CylinderGeometry(.7,1,1,5),mat('white'),log),oriented(world,new T.ConeGeometry(1,1,6),mat('white',0,.75,{flatShading:true}),crown),oriented(world,new T.ConeGeometry(1,1,6),mat('white',0,.8,{flatShading:true}),upper),oriented(world,new T.IcosahedronGeometry(1,0),mat('#ffedab',.1,.8,{emissive:'#e89044',emissiveIntensity:.65}),flowers)];
 const counts=[210,210,210,0];meshes.forEach((m,i)=>m.count=counts[i]);
 return {total:sites.length,apply(k){meshes.forEach((m,i)=>m.count=Math.round(counts[i]+(sites.length-counts[i])*k));}};
}
export function stars(scene){
 const rnd=rand(83),p=[],colors=[];for(let i=0;i<850;i++){let a=rnd()*TAU,b=Math.acos(rnd()*2-1),r=18+rnd()*6;p.push(r*Math.sin(b)*Math.cos(a),r*Math.cos(b),r*Math.sin(b)*Math.sin(a));const c=new T.Color(rnd()>.5?'#a6c9bd':'#d7ac6f');c.multiplyScalar(.22+rnd()*.63);colors.push(c.r,c.g,c.b);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));scene.add(new T.Points(g,new T.PointsMaterial({size:.028,vertexColors:true,transparent:true,opacity:.8})));
}
