import * as T from 'three'
import { scene, shared, TAU, rnd, noiseField, canvasTexture, mesh, clamp, V, sin, cos } from './core'
const fog = new T.Fog(0xd6ebe3, 48, 150)
scene.fog = fog
const key = new T.DirectionalLight(),
  fill = new T.HemisphereLight(),
  rim = new T.DirectionalLight()
scene.add(key, fill, rim)
key.position.set(-58, 50, 7)
rim.position.set(-28, 17, -45)
key.castShadow = true
key.shadow.mapSize.setScalar(2048)
Object.assign(key.shadow.camera, { left: -42, right: 42, top: 36, bottom: -36, near: 3, far: 148 })
key.shadow.camera.updateProjectionMatrix()
key.shadow.bias = -0.00015
key.shadow.normalBias = 0.042
export function atmosphere(m: number) {
  shared.mood.value = m
  fog.color.setHex([0xadcfd1, 0xc18491, 0x2e4874][m])
  fog.near = [62, 57, 55][m]
  fog.far = [161, 166, 162][m]
  shared.mist.value.setHex([0x9dc7cc, 0xc18b9e, 0x294872][m])
  key.color.setHex([0xffdd9c, 0xffac70, 0x90bfff][m])
  key.intensity = [3.05, 1.76, 0.84][m]
  fill.color.setHex([0xceeeff, 0xffc4df, 0x99baf2][m])
  fill.groundColor.setHex([0x94d2ce, 0xbf729a, 0x4761b2][m])
  fill.intensity = [1.56, 1.31, 0.87][m]
  rim.color.setHex([0xffdb93, 0xff6726, 0x609aff][m])
  rim.intensity = [2.35, 4.31, 1.53][m]
}
const noise3 = new T.Data3DTexture(
  Uint8Array.from({ length: 64 ** 3 }, () => rnd(0, 256)),
  64,
  64,
  64,
)
noise3.format = T.RedFormat
noise3.type = T.UnsignedByteType
noise3.wrapS = noise3.wrapT = noise3.wrapR = T.RepeatWrapping
noise3.minFilter = noise3.magFilter = T.LinearFilter
noise3.needsUpdate = true
const sky = new T.ShaderMaterial({
  uniforms: { ...shared, volume: { value: noise3 } },
  side: T.BackSide,
  depthWrite: false,
  vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
  fragmentShader: `varying vec3 ray;uniform float mood,time,power; uniform highp sampler3D volume;
 uniform vec3 mist;
 float noise3(vec3 p){return texture(volume,(p+.5)/64.).r;}
 float fbm(vec3 p){
 float f=0.;float a=.53;
 for(int j=0;j<5;j++){f+=a*noise3(p);p=p*2.09+vec3(2.,5.,7.);a*=.49;}
 return f;}
 float den(vec3 p){
 vec3 q=p*vec3(.092,.114,.092)+time*vec3(.021,0.,.008);
 float curl=noise3(q*1.84);
 float vol=fbm(q+curl*.45);
 return vol+.22*noise3(q*.52)+.039*(-9.25-p.y)-.694;}
 float rand(vec2 p){return fract(sin(dot(p,vec2(41.53,77.97)))*8972.33);}
 void main(){
 vec3 d=normalize(ray+1.e-6); float y=d.y;
 bool n=mood>1.5; bool s=mood>.5&&!n;
 vec3 sun=normalize(vec3(-.41,.078,-1.));
 float l=length(sun-d);
 vec3 horizon=n?vec3(.063,.105,.215):s?vec3(1.,.278,.113):vec3(1.23,.98,.71);
 vec3 zen=n?vec3(.004,.008,.056):s?vec3(.184,.035,.235):vec3(.012,.177,.292);
 vec3 sky=mix(horizon,zen,smoothstep(-.16,.157,y+.088));
 vec3 light=n?vec3(.32,.55,1.):s?vec3(1.5,.42,.088):vec3(1.,.69,.31);
 vec3 coord=vec3(d.xz/(abs(y+.071)+.15),3.4);
 float curl=fbm(coord*vec3(2.4,1.84,.9)+vec3(time*.013,0.,0.));
 float a=smoothstep(.39,.76,curl);
 sky=mix(sky,n?vec3(.09,.145,.32):s?vec3(1.1,.33,.22):vec3(1.2,1.13,.97),a*(n?.29:.326));
 sky+=light*(.025/(l+.041)+.44*exp(-l*9.))*(n?.34:1.);
 sky+=light*(1.-smoothstep(.029,.031,l))*3.;
 if(n){
 vec2 st=vec2(atan(d.x,d.z),asin(clamp(y,-1.,1.)))*221.;
 float id=rand(floor(st));
 sky+=vec3(.91,.91,1.4)*max(0.,1.-length(fract(st)-.5)*3.8)*step(.982,id)*(1.3+.6*sin(time*2.+id*479.));
 }
 float bearing=atan(d.x,d.z);
 for(int i=0;i<4;i++){
 float k=float(i);
 float v=fbm(vec3(13.*bearing,7.137*k,6.));
 float line=(v-.47)*.32-.066-.039*k;
 sky=mix(sky,mix(mist,zen,.34+.152*k),smoothstep(line+.0,line+.004,line*2.-y)*smoothstep(-.29,.06,y)*.89);
 }
 sky=mix(sky,mist,1.-smoothstep(-.36,-.07,y));
 if(y<-.017){
 float dist=max(0.,(-1.5-cameraPosition.y)/min(y,-.001));
 float opacity=0.;vec3 acc=vec3(0.);
 float stride=clamp(.82/abs(y),.74,3.1);
 dist+=stride*(.34+.32*rand(gl_FragCoord.xy));
 vec3 shadow=n?vec3(.021,.048,.117):s?vec3(.29,.094,.246):vec3(.064,.203,.274);
 vec3 white=n?vec3(.31,.47,.77):s?vec3(1.4,.48,.33):vec3(1.53,1.44,1.19);
 for(int i=0;i<35;i++){
 if(dist>244.||opacity>.99)break;
 vec3 p=cameraPosition+dist*d;
 float rho=den(p);
 if(rho>0.){
 float soft=clamp((rho-den(p+vec3(-2.24,1.91,-2.2)))*3.65,0.,1.);
 float diffuse=clamp(.33+(p.y+10.)*.106+soft*.71,0.,1.);
 vec3 cloud=mix(shadow,white,diffuse*diffuse)+light*.08*soft;
 float al=(1.-exp(-rho*stride*1.18))*(1.-opacity);
 acc+=mix(cloud,mist,smoothstep(95.,225.,dist))*al;opacity+=al;
 }
 dist+=stride;
 }
 sky=sky*(1.-opacity)+acc;
 }
 gl_FragColor=vec4(sky,1.);
 }`,
})
const skyMesh = mesh(new T.SphereGeometry(400, 40, 22), sky)
skyMesh.frustumCulled = false
skyMesh.renderOrder = 5
const wisps: T.Sprite[] = []
export function clouds() {
  const f = noiseField(256),
    map = canvasTexture(256, 256, (c) => {
      const im = c.createImageData(256, 256)
      for (let i = 0; i < f.length; i++) {
        const X = ((i % 256) - 128) / 128,
          Y = ((i >> 8) - 128) / 128,
          a = clamp(1 - X * X - Y * Y)
        im.data.set([255, 255, 255, 255 * clamp((0.55 + f[i] * 0.86) * a * a)], i * 4)
      }
      c.putImageData(im, 0, 0)
    })
  for (let i = 0; i < 106; i++) {
    const a = rnd(0, TAU),
      r = rnd(7, 68),
      x = r * cos(a),
      z = r * sin(a),
      y = rnd(-12, -5.8)
    const s = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, transparent: true, fog: false }))
    s.position.set(x, y, z)
    s.userData = { x, y, z }
    s.scale.set(rnd(12, 39), rnd(5, 13), 1)
    scene.add(s)
    wisps.push(s)
  }
}
export function air(t: number) {
  const m = shared.mood.value
  wisps.forEach((s, i) => {
    s.position.x = s.userData.x + sin(0.075 * t + i) * 4
    s.position.y = s.userData.y + sin(0.14 * t + i) * 0.63
    s.material.color.setHex([0xe4f5ec, 0xfda79b, 0x4b6fa9][m])
    s.material.opacity = 0.32 + 0.25 * sin(i * 1.9 + t * 0.25)
  })
}
export const finish = {
  uniforms: {
    ...shared,
    tDiffuse: { value: null },
    origin: { value: new T.Vector2(0.5, 0.5) },
    lamp: { value: new T.Vector2() },
  },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 origin,lamp;uniform float time,mood,power;
 void main(){
 vec3 c=texture2D(tDiffuse,vUv).rgb;
 vec2 q=vUv-.5;
 vec2 p=(vUv-origin)*vec2(1.777,1.);
 float a=atan(p.y,p.x),r=length(p);
 float rays=pow(max(0.,.52+.21*sin(31.*a+time*.38)+.19*sin(19.*a-time*.27)+.08*sin(66.*a+time)),4.);
 c+=vec3(1.18,.72,.28)*power*(rays+.042)*exp(-r*2.7)*(.27+.31*smoothstep(.13,.3,r));
 vec2 ls=(vUv-lamp)*vec2(1.777,1.);
 float rad=length(ls);float ang=atan(ls.x,ls.y);
 float beam=.7+.19*sin(23.*ang)+.08*sin(38.*ang+time*.12)+.08*sin(57.*ang);
 if(mood<1.5)c+=vec3(.65,.38,.12)*pow(max(0.,beam),5.)*exp(-rad*3.4)*smoothstep(.045,.16,rad)*.48;
 c*=1.-.5*dot(q,q)-.45*pow(abs(q.y)*2.,6.);
 c+=vec3(.009,.013,.018)*(mood<.5?1.:.28);
 gl_FragColor=vec4(c,1.);
 }`,
}
