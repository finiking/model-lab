import * as T from 'three'
import {
  mesh,
  grid,
  scene,
  shared,
  PI,
  TAU,
  V,
  sin,
  cos,
  rnd,
  clamp,
  glow,
  glowTex,
  plain,
  jade,
  lit,
  column,
  box,
  ell,
  round,
  rod,
  gold,
} from './core'
const waterGLSL = `
uniform float time,mood,power;
varying vec2 vt;varying vec3 wp;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float noise(vec2 p){
 vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
}
float layers(vec2 uv){
 return noise(uv)*.53+.25*noise(uv*2.03)+.14*noise(uv*4.11)+.08*noise(uv*8.1);
}`
const vert = `varying vec2 vt;varying vec3 wp;uniform float time;
void main(){
 vt=uv;wp=position;wp.z+=.029*sin(time*2.+position.x*7.+position.y*2.);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const falls = new T.ShaderMaterial({
  uniforms: shared,
  vertexShader: vert,
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  forceSinglePass: true,
  fragmentShader:
    waterGLSL +
    `
 void main(){
 float u=vt.x,v=vt.y;
 float stream=wp.y*.45+time*3.26;
 float x=u+.045*(layers(vec2(u*10.,stream*.4))-.5);
 float q=layers(vec2(x*22.,stream*.63));
 float f=layers(vec2(x*53.,stream*1.48));
 float a=smoothstep(.0,.085,min(x,1.-x)+.078*(q-.5));
 float filaments=smoothstep(.45,.86,q*.65+f*.35);
 bool sunset=mood>.5&&mood<1.5;
 vec3 base=sunset?vec3(1.32,.33,.046):vec3(.01,.54,.61);
 vec3 crest=sunset?vec3(2.,1.39,.49):vec3(1.08,1.85,1.82);
 float foam=clamp(filaments*1.2+.48*(1.-smoothstep(.015,.12,v))+.57*smoothstep(.75,.98,v),0.,1.);
 vec3 rainbow=.5+.5*cos(12.*u+vec3(0.,2.,4.)+v*3.+time*.34);
 vec3 col=mix(base,crest,foam)+f*f*.3+rainbow*foam*(.085+.38*power);
 if(mood>1.5)col*=vec3(.18,.61,.83);
 float alpha=a*smoothstep(-13.,-4.,wp.y)*(.55+.32*q+.16*foam);
 gl_FragColor=vec4(col*(1.+power*.42),alpha);
 }`,
})
const pool = new T.ShaderMaterial({
  uniforms: shared,
  vertexShader: vert,
  side: T.DoubleSide,
  fragmentShader:
    waterGLSL +
    `
 void main(){
 vec2 p=wp.xz;
 float a=layers(p*1.85+time*.4);float b=layers(p*2.1+vec2(a-time*.35,a));
 float caustic=pow(max(1.-abs(b-.55),0.),34.);
 float l=sin(45.*b+a*10.+time);
 vec3 c=mix(vec3(.004,.264,.173),vec3(.045,.789,.627),a)+vec3(.19,.62,.48)*caustic+.12*max(0.,l);
 gl_FragColor=vec4(c,1.);
 }`,
})
const spray: T.Sprite[] = []
function plunge(
  x: number,
  y: number,
  z: number,
  end: number,
  width: number,
  dx: number,
  dz: number,
  out: number,
) {
  const g = grid(40, 62, (u, v) => {
    const w = width * (u - 0.5) * (1 + v * 0.17) + sin(u * 10 + v * 9) * 0.048
    const k = out * (1 - (1 - v) ** 7) + 0.28 * v + 0.08 * sin(u * 23)
    return new V(x + dx * k + w * dz, y - (y - end) * v ** 1.82, z + dz * k - w * dx)
  })
  const o = mesh(g, falls)
  o.renderOrder = 3
  for (let i = 0; i < 14; i++) {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false }),
    )
    s.userData = { x: x + dx * out, z: z + dz * out, y: end, width, i }
    spray.push(s)
    scene.add(s)
    s.renderOrder = 4
  }
  for (let j = 0; j < 4; j++) {
    const v = (j + 0.31) * 0.25
    glow(x + dx * out, y - (y - end) * v, z + dz * out, width * 2.42, 0x56f6fb, 0.18)
  }
}
function basin(x: number, y: number, z: number, w: number, d: number) {
  mesh(
    grid(70, 8, (u, v) => new V(x + w * v * cos(u * TAU), y + 0.053 * sin(PI * v), z + d * v * sin(u * TAU))),
    pool,
  )
  for (let i = 0; i < 50; i++) {
    const a = (TAU * i) / 50
    if (sin(a) > 0.67) continue
    ell(
      new V(x + w * cos(a), y - 0.14, z + d * sin(a)),
      rnd(0.35, 0.66),
      rnd(0.27, 0.53),
      rnd(0.33, 0.69),
      0x5a7769,
    )
  }
}
export function waters() {
  basin(-1.77, 9.18, 5.92, 4.35, 2.88)
  for (let i = 0; i < 32; i++) {
    const a = rnd(0, TAU),
      r = rnd(0.28, 0.83),
      x = -1.77 + 4.36 * r * cos(a),
      z = 5.92 + 2.78 * r * sin(a)
    column(x, 9.258, z, rnd(0.12, 0.29), 0.026, 0x5aa24d)
    if (i % 4 === 0)
      for (let j = 0; j < 8; j++)
        ell(
          new V(x + cos(j * 0.8) * 0.084, 9.36, z + sin(j * 0.8) * 0.084),
          0.068,
          0.125,
          0.075,
          0xff9ead,
          lit,
          round,
          0.5,
        )
  }
  for (const [x, z] of [
    [-5.79, 5.11],
    [2.58, 5.75],
    [-5.48, 7.62],
    [1.46, 8.18],
  ]) {
    column(x, 9.49, z, 0.14, 0.98, 0xcfceb8, jade)
    box(x, 9.88, z, 0.55, 0.14, 0.55, 0xadab98, jade)
    box(x, 10.16, z, 0.33, 0.43, 0.33, 0xff9e34, lit)
    column(x, 10.5, z, 0.55, 0.26, 0x416456, plain, 4, 0.16)
    column(x, 10.72, z, 0.065, 0.2, 0xffcd65, gold)
    glow(x, 10.22, z, 2, 0xffa741, 0.66)
  }
  for (const [x, y, z, w, d] of [
    [-3.96, 2.5, 10.87, 2.73, 1.84],
    [-21, -2, 10.58, 2.38, 1.71],
  ]) {
    for (let i = 0; i < 13; i++) {
      const a = (i * TAU) / 13
      const h = rnd(2.6, 5.8)
      column(
        x + w * 0.79 * cos(a),
        y - h * 0.5 - 0.1,
        z + d * 0.74 * sin(a),
        0.19,
        h,
        0x365b57,
        plain,
        6,
        4.2,
      )
    }
    basin(x, y, z, w, d)
  }
  plunge(-3.93, 9.26, 7.36, 2.52, 3.43, -0.04, 1, 3.87)
  plunge(-4.18, 2.61, 11.6, -12.6, 3.99, -0.1, 1, 2.46)
  plunge(-0.58, 9.23, 7.95, -13, 1.41, 0.13, 1, 4.65)
  plunge(-21.19, 4.14, 7.91, -1.94, 2.48, 0, 1, 2.7)
  plunge(-21.11, -1.88, 11.1, -12.74, 2.71, 0.09, 1, 1.96)
  plunge(-24.92, 4.12, 8.12, -13, 1.36, -0.19, 1, 3.12)
}
export function mist(t: number) {
  spray.forEach((s, i) => {
    const { x, y, z, width } = s.userData,
      v = (i * 0.618 + t * 0.54) % 1
    s.position.set(x + sin(i * 37.3) * width * 0.52 * (v + 0.5), y + v * 1.8, z + cos(i) * v * 1.5)
    s.scale.setScalar(width * (0.85 + v * 1.08))
    s.material.opacity = sin(v * PI) * (0.19 + shared.power.value * 0.32)
    s.material.color.setHex([0xb4fff9, 0xffc995, 0x57c3e9][shared.mood.value])
  })
}
