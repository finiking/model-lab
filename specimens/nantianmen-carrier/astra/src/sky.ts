import * as THREE from 'three'

// Periodic cloud altitude, direct irradiance, weather and fine-scale turbulence.
// Baking the shadow integral in cloud space keeps the moving layer inexpensive.
function cloudField() {
  const N = 1024, mask = N - 1
  const terrain = new Float32Array(N * N), vapor = new Float32Array(N * N)
  const data = new Uint8Array(N * N * 4)
  let seed = 74275
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function octave(n: number, weight: number, folded: number) {
    const m = n - 1
    const gx = new Float32Array(n * n), gy = new Float32Array(n * n)
    for (let i = 0; i < n * n; i++) {
      const a = random() * 6.2831853
      gx[i] = Math.cos(a)
      gy[i] = Math.sin(a)
    }
    for (let y = 0, k = 0; y < N; y++) {
      const j = y * n / N, h = j | 0, v = j - h
      const lower = h * n, upper = ((h + 1) & m) * n
      const sy = v * v * (3 - 2 * v)
      for (let x = 0; x < N; x++, k++) {
        const i = x * n / N, l = i | 0, r = (l + 1) & m, u = i - l
        const sx = u * u * (3 - 2 * u)
        const a = gx[lower+l] * u + gy[lower+l] * v
        const b = gx[lower+r] * (u-1) + gy[lower+r] * v
        const c = gx[upper+l] * u + gy[upper+l] * (v-1)
        const d = gx[upper+r] * (u-1) + gy[upper+r] * (v-1)
        const f = (a + (b-a)*sx)*(1-sy) + (c + (d-c)*sx)*sy
        if (n <= 32) vapor[k] += f * weight
        terrain[k] += weight * (f * (1-folded) + (Math.abs(f) - .17) * folded * 1.6)
      }
    }
  }
  octave(4, .48, 0)
  octave(8, .48, 0)
  octave(16, .43, .16)
  octave(32, .35, .24)
  octave(64, .23, .45)
  octave(128, .14, .63)
  octave(256, .083, .72)
  octave(512, .052, .77)
  for (let i = 0; i < N*N; i++) {
    const h = terrain[i], a = 4*i
    data[a+2] = Math.min(255,Math.max(0, 128 + vapor[i] * 188))
    data[a+3] = Math.min(255,Math.max(0, 128 + (h - vapor[i]) * 994))
    terrain[i] = .94 * Math.sqrt(Math.max(0, Math.min(1, h * .97 + .26)))
    data[a] = terrain[i] * 255
  }
  for (let y = 0, k = 0; y < N; y++) {
    for (let x = 0; x < N; x++, k++) {
      let optical = 0
      for (let s = 1; s < 100; s += 1 + (s >> 2)) {
        const ix = (x - Math.round(s * .46)) & mask
        const iy = (y + s) & mask
        const top = terrain[iy*N + ix]
        optical += Math.min(1, Math.max(0, (top - terrain[k] - .00184*s) / (.025+.0017*s)))
      }
      data[k*4+1] = 255*Math.exp(-optical*.5)
    }
  }
  const tex = new THREE.DataTexture(data,N,N,THREE.RGBAFormat)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

const skyShader = /* glsl */ `
uniform float clockTime;
uniform float aspect;
uniform vec2 orbit;
uniform float polar;
uniform float combat;
uniform sampler2D field;
varying vec2 screenUV;
float sat(float u) { return clamp(u,0.,1.); }
float sq(float u) { return u*u; }
float hash(vec2 p) {
  vec3 v=fract(p.xyx * vec3(.1031,.1030,.0973));
  v += dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float stellar(vec2 p,float size) {
  vec2 uv=p*size, cell=floor(uv);
  float h=hash(cell);
  vec2 q=fract(uv)-.19-.61*vec2(fract(h*85.13),fract(h*270.71));
  float star=exp(-dot(q,q)*260.);
  return star*smoothstep(.935,1.,h)*(.07+.9*sq(fract(h*111.77)));
}
vec3 curtain(vec2 uv) {
  float t=clockTime*.033;
  vec3 light=vec3(0.);
  float x=uv.x*(1.+uv.y*.28) + t*.054 + uv.y*.09*sin(uv.x*4.2 + t*.8);
  vec4 streaks=textureLod(field,vec2(x*.54+t*.018,t*.046),.9);
  vec4 ribbons=textureLod(field,vec2(x*.16-t*.025,t*.025),1.4);
  float rays=.28+1.44*sq(streaks.a)+.73*streaks.g+.44*ribbons.b;
  float sparkle=.35+.57*streaks.g+.4*streaks.a+.67*ribbons.a;
  for(int i=0; i<25; i++) {
    float z=(float(i)+hash(gl_FragCoord.xy))*.04;
    float a=x - z*.24+sin(x*3.+t-z*3.7)*.078+.037*sin(x*9.+z+t*.52);
    float fold=sin(5.*a+z*4.-t)*.057 + sin(14.*a+z*5.-t)*.016+.018*sin(2.*x+1.);
    vec4 wave=textureLod(field,vec2(a*.224+t*.04,z*.049),2.3);
    float h=uv.y-(.017+fold+.146*z+.068*wave.b+.019*ribbons.b);
    float b=smoothstep(-.004,.010,h)*exp(-max(h,0.)*17.);
    vec3 tint=mix(vec3(.008,.46,.249),vec3(.245,.033,.49),smoothstep(.021,.12,h+.035*sin(a*9.)));
    light+=tint*mix(1.,rays,.82*smoothstep(.0,.06,h))*b*(.16+.8*sq(sin(z*3.1416)))*.136;
  }
  return light*(.37+.33*sparkle);
}

vec3 clouds(vec2 xy, float depth, float sunx, float night, vec3 haze) {
  float d=max(.035,depth+.044);
  vec2 ray=vec2(xy.x,1.19);
  vec2 offset=vec2(.43,.16)+orbit*.019+vec2(clockTime*.00028,clockTime*.0021);
  vec2 ground=ray*.422/d;
  float lod=clamp(log2(max(1.0,length(dFdy(ground))*597.)),0.,8.);
  float glow=exp(-abs(xy.x - sunx)*1.9);
  vec3 ocean=mix(vec3(.013,.042,.097),vec3(.0016,.005,.015),night);
  vec3 high=mix(vec3(.161,.251,.431),vec3(.017,.045,.081),night);
  vec3 low=mix(vec3(.014,.034,.078),vec3(.003,.012,.029),night);
  vec3 beam=mix(vec3(1.04,.439,.132),mix(vec3(.058,.18,.232),vec3(.073,.064,.082),combat),night);
  vec2 farUV=ground*.72+offset*.54;
  vec4 veil=textureLod(field,farUV,lod);
  vec3 base=mix(ocean,high*.46,veil.b*veil.b+.24*veil.a);
  float mist=exp(-d*7.);
  vec2 drift=textureLod(field,ground*.18+offset*.18,lod).ba-.5;
  vec2 coord=ground+offset+drift*vec2(.085,.008);
  vec2 stepDir=ground*.107;
  float fogCover=0.;
  vec3 result=vec3(0.);
  float j=hash(gl_FragCoord.xy)*.73+.135;
  for (int i=0; i<34; i++) {
    float h=1.-(float(i)+j)*.02941;
    vec2 sampleUV=coord-h*stepDir;
    vec4 layer=textureLod(field,sampleUV,lod);
    float volume=smoothstep(.0,.143,layer.r-h);
    if(volume>.002) {
      float light=layer.g*exp(-max(0.,layer.r-h)*5.8);
      float sky=sq(sat(.68*layer.r+.19*layer.a+.17*layer.g));
      vec3 bounce=mix(low,high,sky);
      vec3 sunlight=beam*(.30+1.19*glow)*light;
      float alpha=volume*(1.-fogCover);
      result+=(bounce+sunlight)*alpha;
      fogCover+=alpha;
      if(fogCover>.986) break;
    }
  }
  vec3 c=result+(1.-fogCover)*base;
  vec4 highCloud=textureLod(field,ground*vec2(.19,.65)+offset*.81,lod*.8);
  float cirrus=smoothstep(.59,.97,highCloud.b+.13*highCloud.a);
  c=mix(c,high+beam*.39,cirrus*.23);
  c=mix(c,haze,mist*.85);
  return c;
}

void main(){
  float night=polar+combat;
  vec2 uv=screenUV;
  vec2 xy=vec2((uv.x-.5)*aspect,uv.y);
  float limb=.679 - .094*sq(xy.x+.14)-.032*xy.x-clamp(orbit.y,-.32,1.25)*.164;
  float h=uv.y-limb;
  float sunx=-.361*min(aspect,1.94)+orbit.x*.065;
  vec2 delta=vec2(xy.x-sunx,h-.014);
  float rad=length(delta);
  float lat=abs(delta.x);
  float warmth=exp(-lat*2.25);
  float y=max(0.,h);
  float dust=hash(gl_FragCoord.xy);
  vec3 horizon=mix(vec3(.044,.369,1.1),vec3(1.47,.418,.054),smoothstep(.09,.95,warmth));
  vec3 polarHaze=vec3(.019,.26,.47);
  vec3 redHaze=mix(vec3(.024,.113,.375),vec3(.665,.12,.026),warmth);
  horizon=mix(horizon,mix(polarHaze,redHaze,combat),night);
  vec3 blue=mix(vec3(.02,.127,.39),vec3(.003,.021,.066),night);
  vec3 deep=mix(vec3(.0033,.0071,.023),vec3(.0007,.0014,.0074),night);
  // Tangential column of air above the curved limb. Relative Rayleigh
  // cross sections at red, green and blue wavelengths, plus the phase term.
  vec3 beta=vec3(.188,.439,1.);
  float mu=cos(min(rad,1.57));
  float phase=.75*(1.+mu*mu);
  float optical=exp(-y*32.)*2.35;
  vec3 scatter=(1.-exp(-beta*optical))*phase;
  vec3 rim=scatter*vec3(.11,.22,.37)*(1.-.82*night)*(1.-.88*warmth);
  vec3 c=deep+blue*exp(-y*20.)+horizon*exp(-y*65.)+rim;

  c+=horizon*exp(-y*335.)*.62;
  c+=vec3(.58,.145,.013)*exp(-rad*6.7)*(1.-night)*.32;
  vec2 starPos=xy+orbit*.069;
  float stars=stellar(starPos,116.)+.62*stellar(starPos,164.);
  c+=vec3(.86,.91,1.)*1.5*stars*smoothstep(.024,.274,h)*(.48+.52*night);
  if (polar>.5 && h>0.) c+=curtain(vec2(xy.x+orbit.x*.04,h))*smoothstep(.0,.023,h);
  if(h<.001){
    vec3 under=clouds(xy,-h,sunx,night,horizon);
    c=mix(c,under,1.-smoothstep(-.033,.001,h));
  }
  if(night<.5) {
    float sun=1.-smoothstep(.0125,.0145,rad);
    float veil=exp(-max(0.,-h)*9.);
    float glow=(.35*exp(-7.2*rad)+1.26*exp(-28.*rad)+2.07*exp(-64.*rad))*veil;
    float flare=exp(-abs(delta.y)*383.-lat*6.);
    c+=vec3(1.,.30,.038)*glow+vec3(1.,.76,.33)*sun*5.3;
    c+=vec3(1.,.57,.29)*flare*.49;
  }
  c+=vec3((dust-.5)*(.00072+max(c.g,0.)*.007));
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeSky(scene: THREE.Scene) {
  const uniforms = {
    clockTime: {value: 0}, aspect: {value: 1.778},
    polar: {value: 0}, combat: {value: 0},
    orbit: {value: new THREE.Vector2()}, field: {value: cloudField()}
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 screenUV;
      void main() {
        screenUV=uv;
        gl_Position=vec4(position.xy,1.,1.);
      }
    `,
    fragmentShader: skyShader,
    uniforms, depthTest: true, depthWrite: false, fog: false
  }))
  sky.name = 'Stratosphere • 42 km'
  sky.frustumCulled = false
  sky.renderOrder = 500
  scene.add(sky)
  const view = new THREE.Vector3()
  return (time:number,mood:'terminator'|'aurora'|'combat',camera:THREE.PerspectiveCamera) => {
    uniforms.clockTime.value=time
    uniforms.polar.value=Number(mood==='aurora')
    uniforms.combat.value=Number(mood==='combat')
    uniforms.aspect.value=camera.aspect
    camera.getWorldDirection(view)
    uniforms.orbit.value.set(view.x+.43,view.y+.31)
  }
}
