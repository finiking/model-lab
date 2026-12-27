import * as T from 'three'
import {recordAssembly,Parts,V,canvas,rand,range,pick,texture,faceMat,panel,label,painted,lamp,steel,halo} from './kit'
import {figure,floorH,groundH} from './architecture'
export const signSwings:T.Group[]=[]
export const reflectionSources:{p:T.Vector2,c:T.Color}[]=[]
export const wetUniforms={mirror:{value:null as T.Texture|null},time:{value:0},wet:{value:1},light:{value:1},locations:{value:[] as T.Vector2[]},colors:{value:[] as T.Color[]}}
function enamel(p:Parts,x:number,y:number,z:number,w:number,h:number,lines:string[],ink:string,field:string,gloss=true,angle=0) {
  recordAssembly('projecting sign')
  if(z>5.5)z+=.80
  const mount=new T.Group();p.group.add(mount);mount.position.set(x,y+h/2,z);mount.rotation.y=angle
  const blade=new Parts('Projecting enamel sign',mount)
  blade.box([0,-h/2,0],[w+.065,h+.08,.18],'#504a3c',steel)
  blade.box([0,-h/2,0],[w+.13,h-.12,.12],ink,steel)
  for(const k of [-1,1])blade.box([k*w*.48,-h/2,.098],[.024,h-.06,.024],ink,lamp)
  for(const f of [-.20,-.8]){p.box([x,y+h*(f+.5),z-.44],[.08,.09,.88],'#6e6655',steel)}
  const W=256,H=Math.round(256*h/w),{canvas:c,ctx:g}=canvas(W,H)
  g.fillStyle=field;g.fillRect(0,0,W,H)
  for(let i=0;i<1500;i++){g.fillStyle=rand()<.5?'#1919111c':'#d8c8971c';g.fillRect(rand()*W,rand()*H,range(1,4),range(1,4))}
  g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(10,10,W-20,H-20);g.lineWidth=1.4;g.strokeRect(17,17,W-34,H-34)
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
  const top=H*.09,usable=H*.81,step=usable/lines.length
  // Luminous outlined calligraphy, inset from the enamel and its oxidised rim.
  g.font='900 '+Math.min(W*.83,step*.97)+'px "Songti TC","Songti SC",serif'
  for(let i=0;i<lines.length;i++){
    const sy=top+(i+.53)*step;g.shadowColor=ink;g.shadowBlur=gloss?4:1;g.fillText(lines[i],W/2,sy,W*.85)
    if(gloss){g.shadowBlur=0;g.lineWidth=1.1;g.strokeStyle=field;g.strokeText(lines[i],W/2,sy,W*.85)}
  }
  g.shadowBlur=0;g.fillRect(W*.28,H*.054,W*.44,2);g.fillRect(W*.28,H*.95,W*.44,2)
  const mat=faceMat(c,true);panel(mount,mat,[0,-h/2,.106],w,h);panel(mount,mat,[0,-h/2,-.106],w,h,Math.PI)
  blade.finish();signSwings.push(mount)
  if(gloss)halo(mount,[0,-h/2,.13],ink,w*2.4,.11)
  reflectionSources.push({p:new T.Vector2(x,z),c:new T.Color(ink)})
}
export function signs(shell:Parts,body:Parts,core:Parts,rightShell:Parts){
  enamel(shell,-13.86,10.6,7.08,1.80,7.6,[...'龍城叉燒'],'#ff8460','#642c26')
  enamel(shell,-9.50,6.75,7.44,1.40,5.25,[...'大排檔'],'#fbc583','#8d3527',false)
  enamel(shell,-5.22,11.47,7.36,1.59,6.35,[...'牙醫診所'],'#9be5ba','#154d43')
  enamel(body,-3.69,13.72,2.41,1.01,4.65,[...'理髮廳'],'#ffbb81','#713e2c')
  enamel(body,5.37,11.1,2.37,1.61,6.35,[...'跌打醫館'],'#ffc27a','#694126')
  enamel(rightShell,7.11,8.15,7.0,1.42,5.9,[...'茶餐廳'],'#f57b69','#5c2c2c')
  enamel(rightShell,12.35,11.85,7.0,1.43,4.9,[...'麻雀館'],'#8bdbbb','#174e47')
  enamel(rightShell,12.99,5.33,5.1,1.48,2.5,['押'],'#ffb767','#8a3628',true,Math.PI*.43)
  enamel(core,2.8,5.92,1.2,.89,3.36,[...'涼茶'],'#99d7d0','#30535a')
  label(shell.group,'九 龍 冰 室',[-10.88,3.16,6.68],3.8,.71,'#e8d2a2','#384d47')
}
function shop(p:Parts,x:number,z:number,w:number,dental=false,cafe=false){
  recordAssembly('recessed shop')
  const warm=dental?'#b1daba':'#ffb26b',tile=dental?'#a2b1a0':'#a59378'
  p.box([x,1.2,z-.91],[w,2.40,.18],dental?'#7a9b89':'#965c40')
  p.box([x,.075,z],[w,.13,2.1],'#aaa48d')
  for(let i=0;i<2;i++)p.box([x+(i-.5)*(w-.10),1.15,z],[.15,2.3,2.1],tile)
  p.box([x,2.26,z],[w,.13,2.17],'#696356')
  p.box([x,1.97,z+.98],[w-.13,.46,.12],dental?'#234c40':'#713d2d')
  label(p.group,dental?'無牌牙醫診所':cafe?'九龍冰室茶座':'龍城叉燒燒臘檔',[x,2.02,z+1.05],w-.22,.49,warm,dental?'#214d41':'#77382d')
  p.box([x,1.72,z+.81],[w-.36,.075,.075],warm,lamp)
  for(let i=0;i<Math.floor(w/.3);i++){
    p.box([x-w/2+.19+i*.30,2.35,z+1.13],[.294,.07,.78],i%2?(dental?'#44796a':cafe?'#8c8962':'#a55543'):'#c7bba2',painted,[.15,0,0])
  }
  const {canvas:c,ctx:g}=canvas(512,256)
  g.fillStyle=dental?'#9cb9a6':'#bab59d';g.fillRect(0,0,512,256);g.strokeStyle='#6c756a';g.lineWidth=2
  for(let i=0;i<512;i+=36){g.beginPath();g.moveTo(i,0);g.lineTo(i,256);g.stroke()}
  for(let i=0;i<256;i+=28){g.beginPath();g.moveTo(0,i);g.lineTo(512,i);g.stroke()}
  g.fillStyle=dental?'#ccd6bb':'#c9a887';g.fillRect(34,28,94,103);g.fillStyle='#524c41';g.font='bold 21px serif';g.fillText(dental?'齒 科':'燒 味',49,58)
  for(let i=0;i<4;i++)g.fillRect(48,74+i*12,63-i*7,2)
  panel(p.group,faceMat(c,true),[x,.99,z-.80],w-.22,1.71)
  if(dental){
    p.box([x+.57,.69,z+.05],[.70,.22,.85],'#4c827d',steel)
    p.box([x+.57,1.04,z-.31],[.66,.64,.17],'#537f78',painted,[-.25,0,0]);p.tube([x+.57,.10,z],[x+.57,.64,z],.14,'#7e8076')
    p.tube([x-.23,.12,z-.03],[x-.23,1.53,z-.03],.035,'#a8ad9f');p.tube([x-.23,1.53,z-.03],[x+.43,1.4,z+.09],.036,'#aab0a1')
    p.ball([x+.43,1.37,z+.09],[.16,.07,.14],warm,lamp)
    p.box([x-w*.34,.65,z-.35],[.57,1.2,.58],'#a3aaa0')
    label(p.group,'牙 科',[x+.92,1.19,z-.655],.53,.64,'#506655','#b9cbb3')
    p.box([x-1.10,.48,z-.43],[1.06,.76,.57],'#98a699')
    for(let k=0;k<3;k++){
      p.box([x-1.1,.25+k*.22,z-.125],[.88,.18,.055],'#bcc4b1')
      p.box([x-1.1,.25+k*.22,z-.09],[.24,.025,.02],'#737e70')
    }
    for(let k=0;k<5;k++){p.tube([x-1.45+k*.15,.87,z-.45],[x-1.45+k*.15,1.02+.08*(k%2),z-.45],.054,k%2?'#72523d':'#c3c6a9')}
  }else if(cafe){
    p.box([x,.47,z+.04],[w-.38,.77,.65],'#8b8a6a');p.box([x,.89,z+.05],[w-.29,.10,.80],'#b3b39a',steel)
    for(let i=0;i<4;i++)p.tube([x-.85,.95+i*.105,z+.08],[x-.85,1.04+i*.105,z+.08],.24,'#b29769')
    p.tube([x+.67,.92,z],[x+.67,1.51,z],.20,'#a4aba0',steel)
    for(let k=0;k<4;k++){p.tube([x-.33+k*.19,.96,z+.23],[x-.33+k*.19,1.1,z+.23],.065,'#c4c2a9')}
    figure(p,x-.05,.09,z-.34,'#9bada4',.96)
  }else{
    p.box([x,.43,z+.52],[w-.52,.72,.63],tile)
    for(let i=0;i<8;i++)p.box([x-w*.38+i*w*.11,.42,z+.845],[.019,.66,.016],'#726858')
    const glass=new T.MeshStandardMaterial({color:'#b4d0bd',transparent:true,depthWrite:false,opacity:.12,roughness:.18})
    p.box([x,1.10,z+.84],[w-.56,.76,.018],'#eff3dd',glass)
    for(const s of [-1,1])p.box([x+s*(w/2-.27),1.11,z+.77],[.046,.76,.05],'#c2b58f',steel)
    p.tube([x-w*.39,1.57,z+.35],[x+w*.39,1.57,z+.35],.038,'#a99778')
    for(let i=0;i<6;i++){
      const dx=x-w*.33+i*w*.133
      p.tube([dx,1.57,z+.37],[dx,1.46,z+.37],.018,'#69645b')
      p.ball([dx,1.22,z+.37],[.13,.254,.12],i%2?'#934124':'#ab562b',painted,[0,0,-.20])
      p.ball([dx+.055,1.42,z+.37],[.063,.105,.066],'#9a532e')
      p.ball([dx-.06,1.025,z+.37],[.047,.096,.044],'#733c28')
    }
    figure(p,x-.31,.11,z-.24,'#d5c1a2',1.05)
  }
  halo(p.group,[x,1.22,z+.87],warm,w*1.22,.15)
  reflectionSources.push({p:new T.Vector2(x,z+.80),c:new T.Color(warm)})
}
function stool(p:Parts,x:number,z:number){
  p.box([x,.41,z],[.42,.09,.41],'#c74a35')
  for(const s of [-1,1])for(const k of [-1,1])p.box([x+s*.155,.22,z+k*.15],[.06,.36,.064],'#ab3e2c',painted,[k*.09,0,-s*.09])
}
export const steamSprites:T.Sprite[]=[]
export function alley(p:Parts){
  shop(p,-10.70,7.25,5.36);shop(p,7.79,7.03,4.55,true)
  shop(p,-5.83,6.8,3.66,false,true)
  for(let i=0;i<7;i++)stool(p,-7+i*.70,8.67+(i%2)*.40)
  recordAssembly('noodle cart')
  const x=1.83,z=6.94
  p.box([x,.64,z],[1.92,.87,.94],'#969b86',steel);p.box([x,1.11,z],[2.02,.09,1.03],'#b6b3a0',steel)
  for(const k of [-1,1]){
    p.ball([x+k*.7,.21,z+.38],[.21,.21,.055],'#373e39')
    p.tube([x+k*.84,1.13,z-.36],[x+k*.84,2.22,z-.36],.034,'#8d8a70')
  }
  p.box([x,2.23,z],[2.15,.11,1.31],'#a05f45',painted,[-.09,0,0]);label(p.group,'咖 喱 魚 蛋',[x,.73,z+.49],1.48,.38,'#684432','#d6b982')
  p.tube([x-.46,1.14,z],[x-.46,1.42,z],.30,'#a9a48c');p.ball([x-.46,1.41,z],[.245,.022,.245],'#b29965')
  for(let i=0;i<12;i++)p.ball([x+.05+rand()*.64,1.19,z+range(-.32,.32)],[.084,.073,.084],'#c4a16a')
  for(let i=0;i<4;i++)steamSprites.push(halo(p.group,[x-.46,1.55+i*.18,z],'#c9c5ac',.62+i*.11,.13))
  figure(p,x+.7,.09,z-.72,'#e1c9a5')
  for(const [px,pz,coat,um] of [[-12.3,8.72,'#9a7c61',true],[-3.54,7.9,'#606f7a',true],[4.94,8.55,'#a3725c',true],[.35,4.29,'#85947b',false],[-2.4,2.52,'#ae8860',false],[11.8,8.20,'#7d9290',false]] as const)figure(p,px,.085,pz,coat,1.03,um)
  for(let i=0;i<5;i++){const h=range(2.6,6.4),z=2+i*.67;p.wire([-4.4,h,z],[6.8,h+.49,z-.58],range(.42,1),.031,'#353935',13)}
}
export function bridges(core:Parts){
  for(const [idx,f] of [2,4,6,8].entries()){
    recordAssembly('skybridge')
    const y=groundH+f*floorH,z=2.9+(idx%2)*1.46,x1=-4.8,x2=6.9
    // Paired trusses bridge the swept cut in the front row.
    const endZ=z-1.04,dir=new T.Vector3(x2-x1,0,endZ-z),len=dir.length(),yaw=-Math.atan2(dir.z,dir.x)
    core.box([(x1+x2)/2,y,(z+endZ)/2],[len,.16,.87],'#847d68',painted,[0,yaw,0])
    for(const k of [-1,1]){
      const dz=k*.43
      for(const dh of [.35,.68])core.tube([x1,y+dh,z+dz],[x2,y+dh,endZ+dz],.033,'#9e8b6b')
      for(let j=0;j<=12;j++){let t=j/12;const x=x1+t*(x2-x1),zz=z+t*(endZ-z)+dz;core.tube([x,y,zz],[x,y+.69,zz],.027,'#756d59')}
      core.tube([x1,y-.16,z+dz],[x2,y-.16,endZ+dz],.070,'#5e6054')
    }
    if(idx===1||idx===3)figure(core,(x1+x2)/2+.7,y+.1,(z+endZ)/2,idx===1?'#b6956a':'#749193',.9)
  }
  for(let f=0;f<8;f++){
    const y=groundH+f*floorH,s=f%2?1:-1,z=1.75+f%2*.75
    for(let i=0;i<12;i++)core.box([3.1+s*(i/11-.5)*2.2,y+i*floorH/12,z],[.23,.11,.67],'#a19882')
    core.tube([3.1-s*1.1,y+.60,z+.34],[3.1+s*1.1,y+floorH+.60,z+.34],.03,'#8e795d')
    core.box([3.1+s*1.20,y+floorH,z+.28],[.62,.13,1.25],'#969180')
  }
  // Temple pavilion with overlapping barrel tiles and upturned ridge ornaments.
  recordAssembly('temple pavilion')
  const x=-.34,z=3.60
  core.box([x,.16,z],[3.72,.29,2.63],'#a49d86')
  core.box([x,1.13,z-.43],[3.3,1.78,1.10],'#9a5d47')
  for(const u of [-1.47,-.58,.58,1.47])core.tube([x+u,.26,z+.81],[x+u,1.94,z+.81],.092,'#a04932')
  for(const s of [-1,1]){
    core.box([x,2.06,z+s*.59],[3.95,.13,1.41],'#365d50',painted,[s*.31,0,0])
    for(let i=0;i<25;i++){let xx=x-1.95+i*.162;core.tube([xx,2.29,z],[xx,1.87,z+s*1.25],.065,'#5d7966')}
    core.tube([x+s*1.53,2.29,z],[x+s*2.08,2.61,z],.11,'#9a8c59')
  }
  core.tube([x-1.79,2.30,z],[x+1.79,2.30,z],.123,'#a39763')
  label(core.group,'天 后 古 廟',[x,1.72,z+.93],1.74,.43,'#ebcb80','#5f3227')
  for(const s of [-1,1])core.ball([x+s*1.16,1.47,z+.89],[.19,.25,.19],'#dc6740',lamp)
}
export function base(p:Parts,utilities:Parts,deck:Parts){
  const w=33.4,d=20.8
  p.box([0,-4.21,0],[w+.32,.52,d+.34],'#1d282b',steel)
  p.box([0,-3.93,0],[w+.34,.055,d+.35],'#c19c60',steel)
  p.box([0,-3.77,0],[w,.25,d],'#374043')
  p.box([0,-3.58,0],[w-.25,.18,d-.25],'#67675c')
  deck.box([0,-.22,0],[w-.23,.37,d-.22],'#696957')
  deck.box([0,-.43,0],[w-.16,.052,d-.14],'#b7a676',steel)
  for(let x=-15.7;x<16;x+=4.5){
    p.box([x,-2.03,-8.36],[.73,3.28,1.1],'#6e6a5a')
    p.box([x,-2.03,6.1],[.69,3.28,.82],'#767365')
  }
  const glass=new T.MeshPhysicalMaterial({color:'#83b9b4',transparent:true,opacity:.058,roughness:.29,transmission:0,depthWrite:false,side:T.DoubleSide})
  for(const s of [-1,1]){
    p.box([0,-1.99,s*d/2],[w-.26,3.01,.04],'#ffffff',glass);p.box([s*w/2,-1.99,0],[.04,3.01,d-.26],'#ffffff',glass)
    for(const k of [-1,1])p.box([s*(w/2-.08),-1.97,k*(d/2-.085)],[.095,3.05,.095],'#bba573',steel)
  }
  label(p.group,'K O W L O O N    ·    1 : 1 5 0',[6.8,-4.20,d/2+.18],7.5,.32,'#3e3f35','#b9a172')
  for(let j=0;j<3;j++){
    for(let i=0;i<19;i++){
      const x=-15.72+i*1.48+(j%2)*.46;utilities.box([x,-2.28+j*.36,-3+Math.sin(i*.60)*.6],[range(1.29,1.45),.34,1.38],pick(['#827966','#777863','#9e9177','#8c8b76']))
    }
  }
  for(let j=0;j<6;j++){
    const y=-2.16+(j%3)*.49,z=8.87-j*.65,col=pick(['#a7714b','#687a74','#ad815d','#727e75','#805a41'])
    utilities.tube([-16.05,y,z],[15.98,y,z],j%3===0?.21:.13,col)
    for(let x=-15;x<16;x+=2.65)utilities.tube([x,y,z],[x+.12,y,z],j%3===0?.25:.17,'#635e50')
    const xx=-12+j*4.65
    utilities.tube([xx,y,z],[xx,y,z-4.68],.13,col);utilities.tube([xx,y,z-4.68],[xx,-.25,z-4.68],.13,col)
    utilities.tube([xx+1,y,z],[xx+1,y+.34,z],.045,'#93774e')
    const ring=new T.Mesh(new T.TorusGeometry(.24,.034,6,12),new T.MeshStandardMaterial({color:'#a4563a'}));ring.position.set(xx+1,y+.34,z);ring.rotation.x=Math.PI/2;utilities.group.add(ring)
  }
  for(let j=0;j<5;j++){
    const x=13.3+j*.5
    utilities.tube([x,-1.65,-9.58],[x,-1.65,9.63],.13,j%2?'#a07c57':'#7c8373')
  }
  for(const x of [-11.5,-4,3.5,11]){utilities.box([x,-2.36,8.35],[.30,.32,3.7],'#8d8972')}
  // The cut passes through a brick drain and several hollow municipal iron mains.
  for(let i=0;i<13;i++)for(let j=0;j<3;j++){
    const x=-15.82+i*.89+(j%2)*.31
    utilities.box([x,-3.36+j*.34,9.63],[.84,.31,.81],pick(['#9b927e','#a29a82','#7f8474','#8c8e79']))
  }
  for(const [x,rad,y,col] of [[-13.25,.41,-2.26,'#917559'],[-7.8,.31,-2.66,'#607a71'],[1.50,.49,-2.98,'#8d7258'],[10.66,.31,-2.73,'#638077']] as const){
    utilities.tube([x,y,6.63],[x,y,10.12],rad,col)
    utilities.tube([x,y,9.98],[x,y,10.24],rad+.07,'#a08d71')
    utilities.tube([x,y,10.245],[x,y,10.259],rad*.84,'#253c3b')
    utilities.tube([x,y,10.23],[x,y,10.261],rad*.69,'#293b36')
  }
  for(let i=0;i<3;i++){
    const yy=-3.16+i*.49,xx=-2.9+i*1.12
    utilities.tube([xx,yy,9.1],[14.9,yy,9.1],.094,i%2?'#788e7d':'#ab8462')
    utilities.tube([xx,yy,9.1],[xx,yy+.43,9.1],.092,'#9e8669')
    utilities.tube([xx,yy+.43,9.1],[xx,yy+.43,7.02],.093,'#8a7e65')
    utilities.tube([14.89,yy,9.1],[14.89,yy,6.8],.1,'#817963')
  }
  // Open U-channel under the early masonry.
  for(const x of [-3.4,-2.1])utilities.box([x,-2.14,-2.4],[.20,.63,13.0],'#838374')
  utilities.box([-2.75,-2.43,-2.4],[1.4,.12,13.0],'#52645e')
}
export function wetFloor(parent:T.Object3D){
  const src=reflectionSources.slice(0,16)
  wetUniforms.locations.value=src.map(s=>s.p);wetUniforms.colors.value=src.map(s=>s.c)
  const mat=new T.ShaderMaterial({uniforms:wetUniforms,
    vertexShader:`varying vec2 p;varying vec4 screenPos;void main(){vec4 w=modelMatrix*vec4(position,1.);p=vec2(position.x,-position.y);gl_Position=projectionMatrix*viewMatrix*w;screenPos=gl_Position;}`,
    fragmentShader:`varying vec2 p;varying vec4 screenPos;uniform sampler2D mirror;uniform float time,wet,light;uniform vec2 locations[${src.length}];uniform vec3 colors[${src.length}];
    float hash(vec2 q){return fract(sin(dot(q,vec2(81.34,47.17)))*4387.13);}
    void main(){
      vec2 tile=vec2(p.x*1.35+step(.5,fract(p.y*.63))*.5,p.y*1.26);
      vec2 f=fract(tile);float seam=smoothstep(.016,.065,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
      float grain=hash(floor(p*108.0));float mott=sin(p.x*1.8+sin(p.y*1.23))*sin(p.y*2.4+p.x*.23);
      vec3 base=vec3(.024,.037,.041)*(.72+.18*seam+.12*grain+.15*hash(floor(tile)))*light;
      float ripple=sin(38.*p.y+time*3.+sin(p.x*17.))*sin(8.*p.y-.8*time);
      vec3 tint=vec3(0.);
      for(int i=0;i<${src.length};i++){vec2 q=p-locations[i];float streak=exp(-abs(q.x+.12*sin(q.y*11.+time))*(1.65+.55*sin(q.y*1.4)))*exp(-abs(q.y-1.1)*.36);tint+=colors[i]*streak;}
      base+=wet*(.16+.45*smoothstep(-.50,.36,mott))*(.61+.39*ripple)*tint;
      vec2 uv=screenPos.xy/max(1e-5,screenPos.w)*.5+.5;
      vec2 dist=vec2(sin(p.y*19.+time*2.+p.x*4.)*.0019,ripple*.0014);
      vec3 mirrorColor=texture2D(mirror,uv+dist).rgb;
      base+=mirrorColor*wet*(.24+.58*smoothstep(-.7,.38,mott))*(.76+.24*ripple);
      gl_FragColor=vec4(base,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
  const m=new T.Mesh(new T.PlaneGeometry(33.12,20.46),mat);m.rotation.x=-Math.PI/2;m.position.y=-.005;parent.add(m)
}
