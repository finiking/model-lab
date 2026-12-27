import * as THREE from 'three'

type P = [number, number, number]
type Color = THREE.Color
const light = (hex: number, energy = 1) => new THREE.Color(hex).multiplyScalar(energy)
const gold = light(0xffae42, 2.45), amber = light(0xff7210, 1.85)
const soft = light(0xffd789, 1.3), bulb = light(0xffe599, 3.8)
const wood = light(0x66180e), lacquer = light(0xbc2116), dark = light(0x110f1c)
const red = light(0xff250b, 2.5), glass = light(0x163052)
const blue = light(0x78dfff, 2.1), pearl = light(0xb8c6e2, 0.56)
const sides = [-1, 1]
const vec = (p:P) => new THREE.Vector3(...p)
const shift = (p:P, x:number,y:number,z:number): P => [p[0]+x,p[1]+y,p[2]+z]

// One vertex-colour batch per vessel. Metal, silk and glass are lit locally by the deck lamps.
class Batch {
  vertices:number[]=[]
  rgb:number[]=[]
  quad(a:P,b:P,c:P,d:P,color:Color,gain=1){
    this.vertices.push(...a,...b,...d,...b,...c,...d)
    for(let k=0;k<6;k++)this.rgb.push(color.r*gain,color.g*gain,color.b*gain)
  }
  side(x1:number,x2:number,y1:number,y2:number,z:number,c:Color){
    this.quad([x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z],c)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:Color){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z-d/2,k=z+d/2
    this.side(l,r,b,t,f,c);this.side(l,r,b,t,k,c)
    for(const X of [l,r])this.quad([X,b,f],[X,b,k],[X,t,k],[X,t,f],c,.7)
    this.quad([l,t,f],[l,t,k],[r,t,k],[r,t,f],c,1.2)
    this.quad([l,b,f],[l,b,k],[r,b,k],[r,b,f],c,.46)
  }
  rod(a:P,b:P,r:number,color:Color,n=4){
    const dir=vec(b).sub(vec(a)).normalize()
    const u=dir.clone().cross(new THREE.Vector3(0,Math.abs(dir.y)>.9?0:1,Math.abs(dir.y)>.9?1:0)).normalize()
    const v=dir.clone().cross(u)
    const point=(p:P,i:number):P=>{
      const t=Math.PI*2*i/n
      return vec(p).addScaledVector(u,r*Math.cos(t)).addScaledVector(v,r*Math.sin(t)).toArray()
    }
    for(let i=0;i<n;i++)this.quad(point(a,i),point(b,i),point(b,i+1),point(a,i+1),color,.83+.17*Math.cos(i*6.283/n))
  }
  // Waterline and curved decks follow a common series of cross sections.
  deck(profile:number[][],y:number,h:number,w:number,c:Color,taper=1){
    for(let i=1;i<profile.length;i++){
      const [x,d,a]=profile[i-1], [u,e,b]=profile[i]
      for(const s of sides){
        this.quad([x,y+a,d*w*s*taper],[u,y+b,e*w*s*taper],[u,y+h+b,e*w*s],[x,y+h+a,d*w*s],c,1-i*.023)
      }
      this.quad([x,y+a+h,-d*w],[u,y+b+h,-e*w],[u,y+b+h,e*w],[x,y+a+h,d*w],c,.72)
    }
    for(const [x,d,a] of [profile[0],profile[profile.length-1]])
      this.quad([x,y+a,-d*w*taper],[x,y+a,d*w*taper],[x,y+a+h,d*w],[x,y+a+h,-d*w],c,.83)
  }
  mesh(){
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.vertices,3))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3))
    return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}))
  }
}
function lantern(b:Batch,x:number,y:number,z:number,r:number,detail:boolean) {
  const at=(a:number,h:number,w:number):P=>[x+r*w*Math.sin(a),y+r*h,z+r*w*Math.cos(a)]
  const segments=detail?8:5
  for(let i=0;i<segments;i++){
    const u=i*Math.PI*2/segments,v=(i+1)*Math.PI*2/segments
    for(const s of sides){
      b.quad(at(u,0,1),at(v,0,1),at(v,1.13*s,.54),at(u,1.13*s,.54),red,.9+.3*Math.cos(u))
    }
  }
  for(const s of sides) b.box(x,y+1.15*r*s,z,r*.9,r*.21,r*.87,gold)
  if(detail)b.box(x,y-r*1.6,z,r*.12,r*.9,r*.12,lacquer)
}
function roof(b:Batch,center:number,half:number,width:number,y:number,h:number,detail:boolean){
  // The hip converges to a shortened ridge. Concave tiled slopes turn up sharply at all four tips.
  const p=(u:number,t:number,s:number):P=>{
    const corner=Math.abs(u)**7
    return [center+u*(half-width*.78*t),
      y+h*(.31*t+.69*t*t)+corner*(.22+.78*(1-t)**2)*Math.min(h*.56,1.5),
      s*width*(1-t)]
  }
  const n=detail?40:20, m=detail?6:4
  const tile=light(0x193047), gilt=light(0xff9212,2),edge=light(0xa14708)
  for(const s of sides) {
    for(let i=0;i<n;i++){
      const u=i*2/n-1,v=(i+1)*2/n-1
      for(let j=0;j<m;j++){
        const a=j/m,d=(j+1)/m
        const A=p(u,a,s),B=p(v,a,s),C=p(v,d,s),D=p(u,d,s)
        b.quad(A,B,C,D,tile,(.4+1.4*d)*(i%2?.8:1))
        if(j===0) {
          b.quad(A,B,shift(B,0,-.33,0),shift(A,0,-.33,0),edge)
          b.rod(A,B,.132,gilt)
          b.rod(shift(A,0,-.33,0),shift(B,0,-.33,0),.064,gold)
        }
        if(j===m-1&&s===1)b.rod(D,C,.17,gold)
        if(i===0||i===n-1){
          const a0=i===0?A:B,a1=i===0?D:C
          b.rod(a0,a1,.13,gold)
          const mid=vec(a0);mid.z=0
          b.quad(a0,a1,[a1[0],a1[1],0],mid.toArray(),tile,1+d)
        }
      }
    }
    for(const u of sides){
      const a=p(u,0,s), tip=shift(a,.53*u,.73,.21*s)
      b.rod(a,tip,.106,gold)
      b.rod(tip,shift(tip,.08*u,.42,0),.061,gold)
      b.rod(a,shift(a,0,-.64,0),.043,wood)
      lantern(b,a[0],a[1]-1.18,a[2],.42,detail)
    }
  }
}
function pleasureBarge(detail:boolean) {
  const b=new Batch()
  const hull=[[-30,2.6,.72],[-28,4.8,.31],[-24,6.6,0],[21,6.6,0],[25,5.8,.16],[29,3.1,.47],[32,.17,.95]]
  b.deck(hull,-1.1,2.86,1,wood,.8)
  b.deck(hull,.26,.17,.969,amber)
  b.deck(hull,.55,.40,.994,dark)
  b.deck(hull,1.44,.23,1.008,gold)
  b.deck(hull,1.79,.16,1.013,light(0x996147))
  b.deck(hull,2,.1,1.025,soft)
  // Teak colonnades around both enclosed decks, with brass fretwork and warm glazing.
  for(const level of [0,1]){
    const floor=2.11+level*4.15, height=3.65, half=level?18:21, width=level?4.48:5.17
    b.box(0,floor+height/2,0,half*2,height,width*2,wood)
    b.box(0,floor+height-.22,0,half*2+.36,.42,width*2+.48,lacquer)
    for(const s of sides){
      const z=s*(width+.05)
      for(let x=-half;x<half;x+=3) {
        const lit=.62+.37*Math.sin(x*x*.53+level)
        b.side(x+.22,x+2.78,floor+.8,floor+3.15,z,light(0xffbf61,lit))
        b.side(x+.3,x+2.7,floor+2.85,floor+3.12,z+s*.04,bulb)
        for(const off of [.83,1.5,2.17]){
          b.side(x+off-.04,x+off+.04,floor+.77,floor+3.23,z+s*.03,wood)
        }
        b.side(x+.12,x+2.88,floor+2.5,floor+2.6,z+s*.06,wood)
        if(detail&&Math.sin(x*7.65+level)>.05){
          const a=x+1.17+.5*Math.cos(x)
          b.side(a-.31,a+.31,floor+.74,floor+1.42,z+s*.04,wood)
          b.side(a-.19,a+.19,floor+1.42,floor+1.76,z+s*.04,wood)
        }
      }
      for(let x=-half;x<=half;x+=3){
        b.box(x,floor+1.82,z+s*.73,.23,3.64,.26,lacquer)
        b.box(x,floor+3.37,z+s*.73,.71,.19,.52,gold)
      }
      const reach=level?20:25, rail=s*(width+1.06)
      for(const y of [.37,.94])b.box(0,floor+y,rail,reach*2,.09,.09,y<.7?wood:gold)
      for(let x=-reach;x<=reach;x+=1.24){
        b.side(x-.056,x+.056,floor,floor+1,rail,level?lacquer:soft)
      }
      for(let i=-2;i<=2;i++){
        b.quad([s*(half+.06),floor+.8,i*1.65-.7],[s*(half+.06),floor+.8,i*1.65+.7],
          [s*(half+.06),floor+3.15,i*1.65+.7],[s*(half+.06),floor+3.15,i*1.65-.7],soft,.56)
      }
    }
  }
  b.box(0,5.83,0,47,.25,12.91,lacquer)
  b.box(0,6.04,0,47.2,.21,13.12,gold)
  b.box(0,6.19,0,47,.13,12.91,wood)
  for(const s of sides) {
    for(let i=-5;i<=5;i++){
      lantern(b,i*4.1,5.07,s*6.6,.47,detail)
      if(Math.abs(i)<5)lantern(b,i*4.1,9.15,s*5.94,.52,detail)
    }
    for(let x=-24;x<=24;x+=3) b.side(x-.47,x+.47,.63,.84,s*6.64,bulb)
    for(const x of [-25.5,26]){
      b.box(x,2.65,3.7*s,.4,1.2,.45,dark)
      b.box(x,3.26,3.7*s,.55,.12,.5,soft)
    }
  }
  roof(b,0,21,6.27,10.06,2.4,detail)
  // An elevated central pavilion gives the silhouette its double eaves.
  b.box(0,12.08,0,15,2.36,5.98,wood)
  for(const s of sides){
    for(let i=-3;i<=3;i++) b.side(i*2-.81,i*2+.81,11.77,12.86,3.03*s,soft)
    b.box(0,12.05,4.13*s,10.8,1.92,.15,wood)
    for(const h of [11.12,12.95])b.box(0,h,4.24*s,10.86,.08,.08,gold)
    b.rod([s*24,2.2,0],[s*24,7.64,0],.108,wood)
    b.rod([s*24,7.64,-1.1],[s*24,7.64,1.1],.079,gold)
    for(const z of sides)lantern(b,s*24,6.72,z,.56,detail)
  }
  roof(b,0,9.6,4.52,13.14,1.95,detail)
  const group=new THREE.Group()
  group.add(b.mesh())
  if(detail){
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=112
    const c=canvas.getContext('2d')!
    c.fillStyle='#ffd373';c.textAlign='center';c.textBaseline='middle'
    c.font='bold 102px "Songti SC", serif'
    Array.from('珠江夜游').forEach((ch,i)=>c.fillText(ch,80+160*i,58))
    const label=new THREE.CanvasTexture(canvas);label.colorSpace=THREE.SRGBColorSpace
    const panel=new THREE.PlaneGeometry(10.45,1.77)
    const ink=new THREE.MeshBasicMaterial({map:label,color:light(0xffffff,2.5),alphaTest:.22})
    for(const s of sides){
      const sign=new THREE.Mesh(panel,ink)
      sign.position.set(0,12,4.25*s);sign.rotation.y=s===1?0:Math.PI
      group.add(sign)
    }
  }
  return group
}

function catamaran(trim:Color){
  const b=new Batch()
  const hull=[[-26,5.7,.1],[-22,6.3,0],[17,6.3,0],[22,5.2,.3],[26,2.2,.8],[28,.14,1.25]]
  b.deck(hull,-1,2.74,1,light(0x304568),.87)
  b.deck(hull,.55,.26,1,trim)
  b.deck(hull,1.65,.51,1.02,pearl)
  b.deck(hull,2.1,.17,1.024,blue)
  for(const i of [0,1]){
    const y=2.25+3.55*i,w=5.7-.59*i,x1=-20+4*i,x2=21-3*i
    b.box((x1+x2)/2-1,y+1.58,0,x2-x1-3,3.16,w*2-.02,glass)
    for(const s of sides){
      const z=w*s
      b.quad([x1-3,y,z],[x2,y,z],[x2-2.85,y+3.2,z],[x1,y+3.2,z],glass)
      b.quad([s<0?x1-3:x2,y,-w],[s<0?x1-3:x2,y,w],
        [s<0?x1:x2-2.85,y+3.2,w],[s<0?x1:x2-2.85,y+3.2,-w],light(0x2a75b7))
      for(let x=x1+1;x<x2-3;x+=2.55){
        const d=z+s*.045
        b.quad([x,y+.52,d],[x+2.3,y+.52,d],[x+1.04,y+2.85,d],[x-1.26,y+2.85,d],
          (i===1?soft:blue),.18+.28*Math.abs(Math.sin(x*12)))
        b.side(x-1.04,x+1.02,y+2.6,y+2.82,d+s*.017,i?soft:blue)
      }
      b.rod([x1-3,y,z],[x1,y+3.2,z],.27,pearl)
      b.rod([x2,y,z],[x2-2.85,y+3.2,z],.17,trim)
      for(let x=x1;x<x2-2;x+=7)b.rod([x,y,z+s*.17],[x-1.4,y+3.12,z+s*.17],.12,pearl)
    }
    b.box((x1+x2)/2-1.65,y+3.26,0,x2-x1+1.4,.53,2*w+.68,pearl)
    b.box((x1+x2)/2-1.65,y+3.32,0,x2-x1+1.55,.22,2*w+.79,trim)
  }
  for(const s of sides){
    b.box(-1,10.32,s*4.98,32,.096,.08,blue)
    for(let i=-17;i<=15;i+=1.8)b.side(i-.045,i+.045,9.26,10.36,s*4.98,pearl)
    b.box(-5,9.83,2*s,13,1.08,1.07,glass)
    b.box(-5,10.4,2*s,13,.09,1.07,soft)
  }
  b.box(8,10,0,7.4,1.9,6.2,glass)
  b.box(8,11.07,0,8,.27,6.9,blue)
  b.rod([4,9.2,0],[2,13.95,0],.29,pearl)
  b.box(2,13.46,0,1,.17,3.5,pearl)
  b.box(2,14.21,0,.31,.35,.32,red)
  const group=new THREE.Group();group.add(b.mesh());return group
}

// A low, additive fan of moving foam, starting at the bow and breaking up astern.
function wakeMaterial(){
  return new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},brightness:{value:1}},transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    vertexShader:`varying vec2 coord;
      void main(){
        coord = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`uniform float clock,brightness;
      varying vec2 coord;
      float hash(vec2 p){
        vec3 a = fract(p.xyx*vec3(.1031,.11369,.13787));
        a += dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
      }
      void main(){
        float x=29.-coord.x;
        float z=abs(coord.y);
        float s=x-clock*5.;
        float n=noise(vec2(s*.52,coord.y*1.02))+noise(vec2(s*2.,coord.y*4.))*.5;
        float edge=6.7*smoothstep(0.,11.,x)+.164*x;
        float d=edge-z+n*1.65-1.15;
        float curls=.6+.4*sin(d*3.1+s*.13+n*3.);
        float foam=(.82*exp(-abs(d)*.81)+.44*curls*exp(-abs(d-2.1)*.29))*(1.-smoothstep(22.,164.,x));
        float aft=smoothstep(49.,62.,x)*(1.-smoothstep(64.,179.,x));
        foam+=aft*(.45*exp(-abs(z-3.5-n)*.32)+.17*exp(-z*.07));
        vec3 col=mix(vec3(.13,.43,.83),vec3(.84,.94,1.),clamp(n*.73,0.,1.));
        float a=foam*brightness*smoothstep(.32,1.36,n)*smoothstep(0.,7.,x);
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}
export function createBoats(scene:THREE.Scene){
  // x at t=12, channel, signed speed (m/s), length scale, optional catamaran accent
  const routes:[number,number,number,number,number?][]=[
    [-440,-400,3.36,1],
    [-42,-476,-4.24,1.03,0x03bfff],
    [290,-283,3.73,.95],
    [554,-351,-4.61,1.09,0x965dff],
    [946,-432,4.37,.87],
    [-277,-891,3.84,.9,0x32ffd5],
    [-674,-309,-3.12,.85,0xff4a7e]
  ]
  const wake=wakeMaterial()
  const fan=new THREE.PlaneGeometry(180,90).rotateX(-Math.PI/2).translate(-61,.18,0)
  const fleet=routes.map(([x,z,speed,scale,accent],i)=>{
    const root=new THREE.Group()
    root.name=i===0?'珠江夜游 · 岭南画舫':accent?'双体游船':'花舫'
    const boat=accent?catamaran(light(accent,2.68)):pleasureBarge(i===0)
    const foam=new THREE.Mesh(fan,wake)
    root.add(boat,foam)
    root.rotation.y=speed<0?Math.PI:0
    root.scale.setScalar(scale)
    scene.add(root)
    return {root,boat,x,z,speed}
  })
  const along=(x:number,v:number,t:number)=>THREE.MathUtils.euclideanModulo(x+(t-12)*v+3900,7800)-3900
  const hero=(time:number)=>new THREE.Vector3(along(fleet[0].x,fleet[0].speed,time),0,fleet[0].z)
  const update=(time:number,_heroState:number,mood:number)=>{
    wake.uniforms.clock.value=time
    wake.uniforms.brightness.value=mood===1?.97:.79
    fleet.forEach(({root,boat,x,z,speed},i)=>{
      root.position.set(along(x,speed,time),0,z)
      boat.position.y=.073*Math.sin(1.39*time+i*2.9)
      boat.rotation.x=.009*Math.sin(1.73*time+i*4.27)
      boat.rotation.z=.003*Math.cos(1.27*time+i*2.35)
    })
  }
  update(12,0,0)
  return {hero,update}
}
