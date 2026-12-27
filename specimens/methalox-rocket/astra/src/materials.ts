import * as T from 'three'

export function random(seed: number) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
}
export function canvasTexture(width: number, height: number, draw: (c:CanvasRenderingContext2D)=>void, color = true) {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  if (color) tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function brushed(seed:number, copper:boolean) {
  const rng=random(seed)
  const tex=canvasTexture(768,256,c=>{
    c.fillStyle=copper?'#e8c9b5':'#d2d5d4'; c.fillRect(0,0,768,256)
    for(let i=0;i<4900;i++){
      const x=rng()*768,y=rng()*256
      c.fillStyle=rng()>.52?'rgba(255,249,232,'+(rng()*.20)+')':'rgba(40,45,48,'+(rng()*.19)+')'
      c.fillRect(x,y,3+rng()*116,.25+rng()*.93)
    }
    for(let i=0;i<45;i++){
      const x=rng()*768,y=rng()*256
      c.beginPath();c.moveTo(x,y);c.lineTo(x+3+rng()*18,y+rng()*3-1.5)
      c.strokeStyle='rgba(75,69,62,.19)';c.lineWidth=.5;c.stroke()
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}
export const heat={time:{value:0},power:{value:1},thermal:{value:0}}
export function makeMaterials() {
  const steelGrain=brushed(49,false), copperGrain=brushed(312,true)
  const metal=(color:number,roughness:number,metalness=.84,map:T.Texture|null=steelGrain)=>
    new T.MeshStandardMaterial({color,roughness,metalness,map,side:T.DoubleSide})
  const hot=(mat:T.MeshStandardMaterial,offset:number)=>{
    mat.onBeforeCompile = (s)=>{
      s.uniforms.uHeatTime=heat.time;s.uniforms.uHeatPower=heat.power;s.uniforms.uThermal=heat.thermal
      s.vertexShader='varying vec3 heatPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nheatPos = position;')
      s.fragmentShader='uniform float uHeatTime,uHeatPower,uThermal; varying vec3 heatPos;\n'+s.fragmentShader
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        float level=clamp(1.0-abs(heatPos.y - (${offset.toFixed(3)}))*1.32,0.0,1.0);
        float flick=.94+.045*sin(10.0*heatPos.y+uHeatTime*3.1)+.014*sin(heatPos.x*27.0-uHeatTime*5.0);
        vec3 wallEmission=mix(vec3(.26,.027,.008),vec3(1.0,.32,.052),level*level);
        outgoingLight += uHeatPower*flick*wallEmission*(.2+.6*level);
        vec3 therm=mix(vec3(.14,.048,.19),vec3(1.0,.24,.028),level);
        therm=mix(therm,vec3(1.0,.78,.24),smoothstep(.58,.96,level));
        outgoingLight=mix(outgoingLight,therm*(.58+.44*max(dot(normal,normalize(vec3(-.4,.6,1.0))),0.0))+.22*outgoingLight,uThermal*.9);
        #include <opaque_fragment>`)
    }
    mat.customProgramCacheKey=()=>'heat-'+offset
    return mat
  }
  return {
    metal:metal(0xadbac0,.29),bright:metal(0xe2e6e5,.21,.92),machined:metal(0x88989d,.32),
    dark:metal(0x37464d,.38,.77),black:metal(0x202b2e,.42,.62),gasket:metal(0x141c20,.61,.28,null),
    frame:metal(0x536168,.42,.76),paint:metal(0x394a4e,.43,.58),edge:metal(0x93a0a0,.32),
    copper:metal(0xd08454,.30,.83,copperGrain),bronze:metal(0x996b45,.34,.82,copperGrain),
    gold:metal(0xe4b472,.26,.78,copperGrain),liner:hot(metal(0xdf8650,.3,.80,copperGrain),-.15),
    hotcan:hot(metal(0xb87949,.38,.70,copperGrain),.09),channel:hot(metal(0xc49060,.31,.79,copperGrain),-.28),
    nozzle:metal(0x7d7772,.33,.88,copperGrain),lip:metal(0x797b8f,.27,.86),
    lox:metal(0x84bbd4,.32,.61),ice:metal(0xc0d3db,.59,.44),fuel:metal(0x438c80,.34,.64),
    blueTag:new T.MeshStandardMaterial({color:0x76b9da,emissive:0x163643,roughness:.4,metalness:.38}),
    greenTag:new T.MeshStandardMaterial({color:0x59b99d,emissive:0x0d2924,roughness:.39,metalness:.36}),
    amber:metal(0xe3a55c,.40,.54),wire:metal(0x302e29,.44,.54),
    bores:metal(0x181619,.65,.27,null)
  }
}
export type Palette=ReturnType<typeof makeMaterials>

export function lightStudio(renderer:T.WebGLRenderer) {
  const w=384,h=192,n=w*h*4, data=new Float32Array(n)
  const panels=[
    [-.61,.61,.52,.30,.62,4.0,3.8,3.45],
    [.73,.20,.60,.13,.67,3.2,3.6,4.25],
    [-.56,.06,-.81,.14,.45,2.2,2.65,3.1],
    [.18,.94,-.28,.48,.25,2.65,2.69,2.6],
    [-.82,-.17,.44,.055,.42,1.45,1.05,.70],
    [.3,-.25,-.92,.32,.13,.85,.97,1.16]
  ]
  for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++){
    const theta=(ix+.5)/w*Math.PI*2-Math.PI,lat=((iy+.5)/h-.5)*Math.PI
    const x=Math.cos(lat)*Math.cos(theta),y=Math.sin(lat),z=Math.cos(lat)*Math.sin(theta)
    const amb=.07+.10*Math.max(0,y);let r=amb*.86,g=amb,b=amb*1.17
    for(const [nx,ny,nz,sw,sh,pr,pg,pb] of panels) {
      const side=Math.max(.001,Math.hypot(nx,nz))
      if(x*nx+y*ny+z*nz<.34) continue
      const u=(x*nz-z*nx)/side/sw,v=(y*side-ny*(x*nx+z*nz)/side)/sh
      const value=Math.exp(-(u*u*u*u+v*v*v*v)*1.35)
      r+=pr*value;g+=pg*value;b+=pb*value
    }
    const i=(iy*w+ix)*4;data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=1
  }
  const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  const gen=new T.PMREMGenerator(renderer)
  const target=gen.fromEquirectangular(env);gen.dispose();env.dispose()
  return target
}

export function gaugeTexture(suffix:string, hue:string) {
  return canvasTexture(192,192,c=>{
    c.fillStyle='#172226';c.fillRect(0,0,192,192)
    c.strokeStyle='#d9ddd3';c.lineWidth=2
    for(let i=0;i<=34;i++){
      const a=.74*Math.PI+i/34*1.52*Math.PI,r=i%5===0?60:68
      c.beginPath();c.moveTo(96+Math.cos(a)*r,96+Math.sin(a)*r);c.lineTo(96+Math.cos(a)*80,96+Math.sin(a)*80);c.stroke()
    }
    c.fillStyle='#d6dfd8';c.textAlign='center';c.font='bold 20px monospace';c.fillText(suffix,96,138)
    c.beginPath();c.moveTo(90,102);c.lineTo(147,46);c.lineTo(101,102);c.fillStyle=hue;c.fill()
    c.beginPath();c.arc(96,96,8,0,Math.PI*2);c.fillStyle='#d8d9c8';c.fill()
  })
}
