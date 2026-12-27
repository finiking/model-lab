import * as T from 'three'
import {box,rod,beam,group,cyl,place,TAU} from './geometry'
import {canvasTexture, type Palette} from './materials'
function plateMaterial(title:string,sub:string) {
  const map=canvasTexture(640,100,c=>{
    c.fillStyle='#263033';c.fillRect(0,0,640,100)
    c.strokeStyle='#99a3a0';c.lineWidth=2;c.strokeRect(3,3,634,94)
    c.fillStyle='#eab274';c.fillRect(19,16,9,66)
    c.fillStyle='#e4e2d5';c.font='bold 39px Menlo';c.fillText(title,44,51)
    c.fillStyle='#b7c1be';c.font='18px Menlo';c.fillText(sub,46,78)
    for(const x of [9,631])for(const y of [10,90]){c.fillStyle='#b8b9af';c.beginPath();c.arc(x,y,3,0,TAU);c.fill()}
  })
  return new T.MeshStandardMaterial({map,metalness:.49,roughness:.5})
}
export function makeStand(scene:T.Scene,m:Palette) {
  const stand=group(scene,'brushed titanium static-fire stand')
  const base=group(stand,'recessed flame trench'), floorY=-3.76, bx=1.97,bz=1.18
  for(const s of [-1,1]){
    box(base,[.63,.30,2.82],[s*1.72,floorY,0],m.frame,.045)
    box(base,[.75,.09,2.92],[s*1.72,floorY-.18,0],m.black,.028)
    box(base,[2.95,.24,.36],[0,floorY-.018,s*bz],m.machined,.03)
    box(base,[3.02,.045,.39],[0,floorY+.12,s*bz],m.edge,.016)
    box(base,[3.15,.04,.38],[0,floorY-.16,s*bz],m.black,.015)
    for(const f of [-1,1]){
      const foot=group(stand,'trench foundation shoe')
      box(foot,[.55,.14,.49],[s*bx,floorY-.21,f*1.12],m.dark,.025)
      for(const k of [-1,1])cyl(foot,.054,.045,[s*bx+k*.17,floorY+.17,f*1.12],m.bright,6)
    }
  }
  const vanes=group(stand,'inclined flame deflector vanes')
  for(let i=-5;i<=5;i++){
    const x=i*.244;box(vanes,[.19,.055,2.03],[x,floorY-.095,0],i%3===0?m.nozzle:m.dark,.016,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.22))
  }
  for(const s of [-1,1]){
    for(let i=0;i<9;i++)box(base,[.39,.012,.08],[s*1.77,floorY+.157,-.77+i*.195],m.gasket,.006)
    for(let i=0;i<4;i++)box(base,[.045,.13,.012],[s*(1.38+i*.084),floorY+.004,1.412],m.amber,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.39))
  }
  const plate=new T.Mesh(new T.PlaneGeometry(1.14,.18),plateMaterial('PA—012   /   FFSC','PROPULSION ARCHIVE     ·     TEST CELL 04'))
  plate.position.set(-.22,floorY-.006,1.364);base.add(plate)
  const gantry=group(stand,'static load frame')
  for(const s of [-1,1]){
    const post=group(gantry,'machined I-section tower')
    const x=s*1.73,z=-.89,y0=floorY+.15,y1=2.82,cy=(y0+y1)/2
    box(post,[.090,y1-y0,.25],[x,cy,z],m.paint,.009)
    for(const zoff of [-.12,.12])box(post,[.22,y1-y0,.043],[x,cy,z+zoff],m.frame,.008)
    const shoe=group(gantry,'gusseted tower mount')
    box(shoe,[.48,.15,.5],[x,y0+.07,z],m.edge,.018)
    for(const zz of [-.17,.17])for(const xx of [-.17,.17])cyl(shoe,.037,.038,[x+xx,y0+.16,z+zz],m.bright,6)
    const gusset=new T.Shape()
    gusset.moveTo(0,0);gusset.lineTo(.57,0);gusset.lineTo(.57,.039);gusset.lineTo(.060,.54);gusset.lineTo(0,.54);gusset.closePath()
    const opening=new T.Path();opening.absarc(.142,.145,.062,0,TAU,true);gusset.holes.push(opening)
    for(const side of [-1,1]){
      const geo=new T.ExtrudeGeometry(gusset,{depth:.023,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:1,curveSegments:10})
      geo.rotateY(-Math.PI/2);place(shoe,geo,m.frame,[x+side*.102,y0+.143,z+.048])
    }
    beam(shoe,[x,y0+.2,.60],[x,y0+1.20,z-.02],.10,.12,m.frame)
    beam(shoe,[x,y0+.17,.64],[x,y0+.17,z],.10,.085,m.dark)
    for(const y of [-2.5,-.65,.7,2.51]) {
      box(post,[.24,.12,.31],[x,y,z],m.dark,.008)
      for(const xoff of [-.067,.067])rod(post,[x+xoff,y,z+.14],[x+xoff,y,z+.175],.026,m.metal,6)
    }
    const loom=group(gantry,'tower service conduit')
    for(let j=0;j<3;j++)rod(loom,[x+s*(.08+j*.042),y0+.20,z-.18],[x+s*(.08+j*.042),y1-.15,z-.18],.016,m.machined,8)
    beam(gantry,[x,y1-.65,z],[s*1.10,y1-.02,z],.10,.14,m.machined)
    beam(gantry,[x,-2.62,z],[s*.55,y0+.04,z],.07,.07,m.paint)
    // Index ticks are etched into each maintenance tower.
    for(let i=0;i<24;i++)box(post,[i%4? .031:.065,.013,.003],[x+s*.037,-2.68+i*.177,z+.144],i%4?m.machined:m.edge)
  }
  const bridge=group(gantry,'overhead reaction bridge')
  const web=new T.Shape()
  web.moveTo(-1.825,-.11);web.lineTo(1.825,-.11);web.lineTo(1.825,.11);web.lineTo(-1.825,.11);web.closePath()
  for(let i=-5;i<=5;i++){
    const hole=new T.Path();hole.absellipse(i*.30,0,.090,.044,0,TAU,true,0);web.holes.push(hole)
  }
  place(bridge,new T.ExtrudeGeometry(web,{depth:.19,bevelEnabled:true,bevelThickness:.007,bevelSize:.006,bevelSegments:2,curveSegments:10}),m.frame,[0,2.78,-.977])
  for(const y of [2.65,2.91])box(bridge,[3.83,.05,.38],[0,y,-.88],m.edge,.013)
  for(const s of [-1,1]){
    const end=group(bridge,'reaction beam shear plate')
    box(end,[.28,.37,.054],[s*1.72,2.68,-.685],m.machined,.025)
    for(const dx of [-.077,.077])for(const yy of [2.57,2.78])
      rod(end,[s*1.72+dx,yy,-.66],[s*1.72+dx,yy,-.63],.029,m.bright,6)
    beam(bridge,[s*.48,2.79,-.88],[s*.48,2.83,.22],.14,.14,m.machined)
    beam(bridge,[s*1.02,2.70,-.88],[s*.42,2.82,.28],.093,.10,m.frame)
    box(bridge,[.32,.09,.49],[s*.5,2.84,-.10],m.dark,.018)
  }
  const marker=new T.Mesh(new T.PlaneGeometry(.90,.14),plateMaterial('TEST CELL   04','VERTICAL THRUST STAND'))
  marker.position.set(.09,2.79,-.711);bridge.add(marker)
  return {stand,base,gantry}
}

export function makeFloor(scene:T.Scene) {
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{uWarm:{value:0},uCold:{value:0},uFire:{value:1}},
    vertexShader:'varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec3 p;uniform float uWarm,uCold,uFire;
    void main(){
      vec2 q=p.xz;float fade=exp(-dot(q,q)*.036);
      vec2 cell=abs(fract(q*1.5+.5)-.5)/max(fwidth(q*1.5),vec2(.001));
      float grid=1.-min(min(cell.x,cell.y),1.);
      float contact=exp(-dot(q/vec2(2.17,1.19),q/vec2(2.17,1.19))*1.25);
      float violet=.28*exp(-dot(q/vec2(1.2,1.18),q/vec2(1.2,1.18))*.88)*uFire;
      vec3 col=mix(vec3(.078,.106,.111),vec3(.18,.21,.22),uCold*.65);
      col=mix(col,vec3(.16,.122,.085),uWarm*.56);
      col=col*(1.-.7*contact)+vec3(.12,.16,.16)*grid*.38+vec3(.19,.14,.54)*violet;
      gl_FragColor=vec4(col,fade*.86);
    }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(54,54),mat);mesh.rotation.x=-Math.PI/2;mesh.position.y=-4.03;mesh.renderOrder=-4;scene.add(mesh)
  return mat
}
