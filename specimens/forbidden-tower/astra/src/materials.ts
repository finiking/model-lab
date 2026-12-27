import * as T from 'three'
import {canvasMap,finish,random,between} from './workshop'

const woodMap=canvasMap(512,256,c=>{
  c.fillStyle='#aa7c57';c.fillRect(0,0,512,256)
  for(let j=0;j<1600;j++){
    const y=between(0,256),x=between(-60,512)
    c.strokeStyle=random()>.5?'rgba(41,22,14,.15)':'rgba(240,187,129,.13)'
    c.lineWidth=between(.2,1.6);c.beginPath();c.moveTo(x,y)
    c.bezierCurveTo(x+42,y+between(-2,2),x+75,y+2,x+between(80,230),y);c.stroke()
  }
})
const bricks=canvasMap(1024,384,c=>{
  c.fillStyle='#613d35';c.fillRect(0,0,1024,384)
  for(let j=0;j<12;j++)for(let i=-1;i<16;i++){
    const x=i*66+(j%2)*33,y=j*32,l=between(0,7)
    c.fillStyle='hsl('+between(6,12)+' 40% '+(39+l)+'%)'
    c.fillRect(x+1,y+1,64,30)
    c.fillStyle='rgba(247,176,120,.15)';c.fillRect(x+2,y+1,62,1.4)
  }
  for(let i=0;i<57000;i++){
    const pale=random()>.48
    c.fillStyle=pale?'rgba(230,179,134,.06)':'rgba(35,24,22,.08)'
    c.fillRect(random()*1024,random()*384,between(.4,4),between(.7,2.8))
  }
  for(let i=0;i<80;i++){
    const x=random()*1024,y=random()*384,g=c.createRadialGradient(x,y,0,x,y,between(15,100))
    g.addColorStop(0,'rgba(84,40,30,.10)');g.addColorStop(1,'rgba(90,30,10,0)')
    c.fillStyle=g;c.fillRect(0,0,1024,384)
  }
})
// Mineral plaster tones down the courses, leaving joints visible in worn patches.
const plasterCanvas=bricks.image as HTMLCanvasElement
const pc=plasterCanvas.getContext('2d')!
pc.fillStyle='rgba(158,75,58,.57)';pc.fillRect(0,0,1024,384)
for(let j=0;j<420;j++){
  const x=between(0,1024),y=between(0,384),r=between(3,59),g=pc.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,j%2?'rgba(187,115,85,.14)':'rgba(80,62,54,.17)');g.addColorStop(1,'rgba(130,74,63,0)')
  pc.fillStyle=g;pc.fillRect(x-r,y-r,r*2,r*2)
}
for(let j=0;j<19500;j++){
  pc.fillStyle=j%2?'rgba(195,154,124,.13)':'rgba(78,58,48,.10)'
  pc.fillRect(random()*1024,random()*384,between(.5,2.5),between(.6,2.8))
}
const waterline=pc.createLinearGradient(0,0,0,384)
waterline.addColorStop(0,'rgba(56,45,37,.30)');waterline.addColorStop(.12,'rgba(60,41,35,0)');waterline.addColorStop(.76,'rgba(50,52,37,0)');waterline.addColorStop(1,'rgba(53,56,42,.52)')
pc.fillStyle=waterline;pc.fillRect(0,0,1024,384)
const stone=canvasMap(512,256,c=>{
  c.fillStyle='#bfb9a7';c.fillRect(0,0,512,256)
  for(let i=0;i<28000;i++){
    c.fillStyle=random()>.5?'rgba(252,247,221,.14)':'rgba(83,77,74,.09)'
    c.fillRect(random()*512,random()*256,between(.5,3),between(.5,2))
  }
  for(let i=0;i<12;i++){
    const x=random()*512,y=random()*256;c.beginPath();c.moveTo(x,y)
    c.bezierCurveTo(x+16,y+4,x+20,y+25,x+68,y+between(3,30));c.strokeStyle='rgba(99,107,101,.1)';c.stroke()
  }
})
const paint=canvasMap(768,112,c=>{
  c.fillStyle='#214b50';c.fillRect(0,0,768,112)
  for(const y of [3,9,19,91,102,108]){
    c.strokeStyle=y===19||y===91?'#648887':'#c79748';c.lineWidth=y%2?2:4;c.beginPath();c.moveTo(0,y);c.lineTo(768,y);c.stroke()
  }
  function scroll(x:number,y:number,s:number){
    c.save();c.translate(x,y);c.scale(s,s)
    c.strokeStyle='#be9b57';c.lineWidth=2.5;c.beginPath()
    for(let a=0;a<8.9;a+=.15){const r=a*2.4;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
    c.stroke();c.restore()
  }
  for(let i=0;i<6;i++){
    const x=i*128
    c.strokeStyle='#be9550';c.lineWidth=2.5
    c.beginPath();c.moveTo(x,55);c.quadraticCurveTo(x+24,41,x+38,24);c.lineTo(x+90,24);c.quadraticCurveTo(x+105,43,x+128,55)
    c.quadraticCurveTo(x+98,70,x+90,87);c.lineTo(x+38,87);c.closePath();c.stroke()
    scroll(x+48,53,.65);scroll(x+81,54,-.62);scroll(x+4,38,.35);scroll(x+119,73,.35)
    c.fillStyle='#c5aa62';c.beginPath();c.arc(x+64,55,4,0,Math.PI*2);c.fill()
    c.strokeStyle='#377884';c.lineWidth=3;c.strokeRect(x+1,12,123,86)
  }
})
const texmat=(map:T.CanvasTexture,color:string,rough=.8)=>{const m=finish(color,rough);m.map=map;return m}
export const snowLevel={value:1},wetLevel={value:0}
const tiles=finish('#ae7229',.36,.24),field=finish('#a87332',.48,.12),marble=texmat(stone,'#eee8da')
const leaf=finish('#ffffff',.95)
function weatherSurface(m:T.MeshStandardMaterial,amount:number) {
  m.onBeforeCompile=shader=>{
    shader.uniforms.snowLevel=snowLevel; shader.uniforms.wetLevel=wetLevel
    shader.vertexShader='varying vec3 vCraftPos;\n'+shader.vertexShader
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 craftP=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      craftP=instanceMatrix*craftP;
      #endif
      vCraftPos=(modelMatrix*craftP).xyz;
      #include <project_vertex>
    `)
    shader.fragmentShader='uniform float snowLevel; uniform float wetLevel; varying vec3 vCraftPos;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=vCraftPos;
      float b=sin(p.x*2.19+p.z*.67)*.18+cos(p.z*2.73-p.x*.51)*.14+sin(p.x*7.1+p.z*4.4)*.055;
      float faceUp=inverseTransformDirection(normalize(vNormal),viewMatrix).y;
      float frost=smoothstep(.55,.86,faceUp+b)*${amount.toFixed(3)}*snowLevel;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.69,.72),frost);
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.19,.65*wetLevel),.98,frost);')
  }
  m.customProgramCacheKey=()=>String(amount)
}
weatherSurface(tiles,.95); weatherSurface(field,.86); weatherSurface(marble,.65); weatherSurface(leaf,.77)
field.side=T.DoubleSide
export const mat={
  tiles,field,marble,leaf,
  brick:texmat(bricks,'#dbb4a2'), stone:texmat(stone,'#9faca7'),wood:texmat(woodMap,'#99603a'),
  walnut:texmat(woodMap,'#5c4339',.46),dark:finish('#262a2a'),brass:finish('#b88a47',.42,.55),
  gilt:finish('#d19740',.31,.45),deepGold:finish('#895228',.54,.22),lacquer:finish('#922f24',.41),
  teal:finish('#296269',.64),blue:finish('#294752',.67),mint:finish('#659387'),cream:finish('#d4b67a'),
  painted:texmat(paint,'#faf5df',.65),screen:finish('#652c21'),inset:finish('#3b2522'),
  paper:new T.MeshStandardMaterial({color:'#c09a61',emissive:'#e99a40',emissiveIntensity:.48,roughness:.94}),
  lamp:new T.MeshStandardMaterial({color:'#efa65c',emissive:'#ff9837',emissiveIntensity:1.05,roughness:.7}),
  bark:texmat(woodMap,'#72533c'),rock:finish('#ffffff',.95),rubble:finish('#505249',.92)
}

// Incised gold cloud-scrolls follow each painted gable's triangular margins.
const gableMap=canvasMap(512,256,c=>{
  const bg=c.createLinearGradient(0,0,0,256);bg.addColorStop(0,'#23464e');bg.addColorStop(1,'#163138')
  c.fillStyle=bg;c.fillRect(0,0,512,256)
  for(let i=0;i<17;i++){c.fillStyle='rgba(149,178,158,.075)';c.fillRect(i*32,0,2,256)}
  const curve=(inset:number,color:string,width:number)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(16+inset,235);c.quadraticCurveTo(184,166,256,18+inset*.7);c.quadraticCurveTo(325,166,496-inset,235);c.closePath();c.stroke()
  }
  curve(0,'#c08c44',6);curve(13,'#af915c',2);curve(31,'#70908b',3)
  for(const side of [-1,1]){
    c.save();c.translate(256,0);c.scale(side,1)
    c.strokeStyle='#ae8a49';c.lineWidth=2.4
    c.beginPath();c.moveTo(20,191);c.bezierCurveTo(66,144,74,237,124,190);c.bezierCurveTo(137,172,110,169,110,182);c.bezierCurveTo(112,198,145,198,166,208);c.stroke()
    for(let j=0;j<6;j++){
      const x=36+j*21,y=156+j*9;c.beginPath();c.ellipse(x,y,9,4,.75,0,6.283);c.stroke()
    }c.restore()
  }
  c.translate(256,154);c.strokeStyle='#dbaf62';c.lineWidth=2.2
  for(let k=0;k<8;k++){c.rotate(Math.PI/4);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-15,-14,-11,-24,0,-34);c.bezierCurveTo(9,-24,14,-13,0,0);c.stroke()}
  c.beginPath();c.arc(0,0,9,0,6.283);c.fillStyle='#ad6a38';c.fill();c.stroke()
})
export const gablePaint=new T.MeshStandardMaterial({map:gableMap,side:T.DoubleSide,roughness:.68})
export const soffit=texmat(woodMap,'#713d24')
soffit.side=T.DoubleSide

const silk=canvasMap(160,256,c=>{
  const g=c.createRadialGradient(77,156,1,81,151,153)
  g.addColorStop(0,'#f7dfa2');g.addColorStop(.55,'#d7bb87');g.addColorStop(1,'#776951')
  c.fillStyle=g;c.fillRect(0,0,160,256)
  for(let i=0;i<11500;i++){
    c.fillStyle=i%2?'rgba(255,234,185,.11)':'rgba(88,74,50,.11)'
    c.fillRect(random()*160,random()*256,between(.3,1.2),between(.6,5))
  }
})
mat.paper.map=silk;mat.paper.emissiveMap=silk
mat.rock.onBeforeCompile=shader=>{
  shader.uniforms.snowLevel=snowLevel
  shader.vertexShader='varying vec3 stoneP;\n'+shader.vertexShader.replace('#include <project_vertex>','stoneP=(instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
  shader.fragmentShader='uniform float snowLevel; varying vec3 stoneP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float strata=sin(stoneP.y*27.+stoneP.x*4.+sin(stoneP.z*7.));
    diffuseColor.rgb*=.87+.13*strata;
    float coat=smoothstep(.74,.99,inverseTransformDirection(normalize(vNormal),viewMatrix).y+strata*.10);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.58,.60),snowLevel*.70*coat);`)
}

export const powder=finish('#bdc6cc',.99)
powder.transparent=true;powder.depthWrite=false
powder.polygonOffset=true;powder.polygonOffsetFactor=-1
powder.onBeforeCompile=shader=>{
  shader.uniforms.snowAmount=snowLevel
  shader.vertexShader='varying vec3 snowP; varying vec2 snowUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    snowP=position;snowUv=uv;
    transformed.y+=.007*sin(position.x*4.2+position.z*3.7);`)
  shader.fragmentShader='uniform float snowAmount; varying vec3 snowP; varying vec2 snowUv;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=snowP.xz;
    float wind=.45*sin(p.x*1.31-p.y*.62)+.30*cos(p.y*2.1+p.x*.71)+.12*sin(p.y*6.3+p.x*3.5)+.05*cos(p.x*19.-p.y*6.);
    float draft=wind+.23*snowUv.y-.15+min(snowUv.y,.12)*1.5;
    float edge=smoothstep(.22,.66,draft)*smoothstep(.012,.065,snowUv.y+.017*sin(p.x*13.+p.y*9.));
    if(snowAmount<.5||edge<.003)discard;diffuseColor.a*=edge*.93;
    diffuseColor.rgb*=.91+.07*smoothstep(.32,.53,draft);`)
}
