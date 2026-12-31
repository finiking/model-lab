import {
  T,
  V,
  Obj,
  PI,
  TAU,
  rnd,
  sin,
  cos,
  std,
  basic,
  mesh,
  group,
  egg,
  stick,
  tor,
  bake,
  surface,
  lathe,
  paint,
  gold,
  granite,
  wood,
  bark,
  trim,
} from './art'
import { noiseGL, time, mood, rock } from './garden'
import { coin } from './life'
import { incense, stoneLight } from './temple'
const vertex = `varying vec3 wp; varying vec2 tex;
void main(){tex=uv;vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`
const floorFrag = `varying vec3 wp;uniform float t,mode;${noiseGL}
float voronoi(vec2 p){
 vec2 i=floor(p),f=fract(p);float b=2.,a=2.;
 for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
  vec2 o=vec2(float(k),float(j));
  vec2 r=o-f+.5+.39*sin(t*1.14+6.28*vec2(hash(i+o),hash(i+o+3.72)));
  float d=dot(r,r);
  b=min(b,max(a,d));a=min(a,d);
 }
 return sqrt(b)-sqrt(a);
}
void main(){
 vec2 x=wp.xz;float n=fb(x*1.53);
 vec2 uv=x*1.68+.35*vec2(fb(x*.83+t*.4),fb(x*.82-t*.41));
 float d=voronoi(uv);
 float net=exp(-d*25.)+.48*exp(-d*8.);
 vec3 c=mix(vec3(.005,.064,.061),vec3(.103,.48,.24),n*n*1.7);
 float sun=smoothstep(.22,.69,fb(x*.35+.6));
 c+=vec3(.22,.58,.24)*net*(.22+sun*.7);
 c*=.49+.55*sun;
 if(mode>.5)c*=mode<1.5?vec3(.94,.45,.26):vec3(.09,.18,.28);
 gl_FragColor=vec4(c,1.);
}`
const waterFrag = `
varying vec3 wp;uniform float t,mode;uniform sampler2D mirror;uniform mat4 mirrorVP;uniform vec4 rings[16];
${noiseGL}
float height(vec2 p){
 return fb(p*vec2(2.9,6.)+vec2(.34,.58)*t)*.52+noise(p*vec2(3.6,13.)-vec2(.72,.35)*t)*.15+sin(p.x*6.+p.y*17.+2.*t)*.026;
}
void main(){
 vec2 p=wp.xz;
 float h=height(p);
 vec2 slope=(vec2(height(p+vec2(.023,0.)),height(p+vec2(0.,.023)))-h)*.86;
 float light=0.;
 for(int i=0;i<16;i++){
  vec2 dx=p-rings[i].xy;float r=length(dx);
  float wave=r-rings[i].z;
  float weight=rings[i].w*exp(-abs(wave)*5.)*smoothstep(.04,.29,r);
  slope+=dx/(r+.0001)*weight*.123*sin(wave*36.);
  light+=weight*smoothstep(.63,1.,cos(wave*36.));
 }
 vec3 n=normalize(vec3(slope.x,1.,slope.y)+1e-6);
 vec3 eye=normalize(cameraPosition-wp+1e-6);
 float fres=pow(max(1.-max(dot(n,eye),0.),0.),3.);
 vec4 q=mirrorVP*vec4(wp,1.);
 vec2 uv=q.xy/q.w*.5+.5;
 vec3 ref=texture2D(mirror,clamp(uv+slope*vec2(.14,.32),.001,.999)).rgb;
 vec3 tint=mode<.5?vec3(.012,.32,.25):mode<1.5?vec3(.062,.165,.129):vec3(.011,.056,.086);
 vec3 c=mix(tint,ref*1.28,.34+fres*.62);
 vec3 R=reflect(-eye,n);
 float spec=pow(max(0.,dot(R,normalize(vec3(-.76,.41,-1.)))),840.);
 vec3 sun=mode<.5?vec3(1.,.9,.58):mode<1.5?vec3(1.,.46,.09):vec3(.58,.79,1.);
 c+=sun*(spec*1.38+light*1.32)+vec3(.11,.44,.37)*pow(max(slope.y,0.),1.5);
 gl_FragColor=vec4(c,.33+fres*.56+min(.52,light*.56+spec));
}`
export const spout = V(4.51, 0, 2.18)
const bamboo = std(0xc4ad4f, 0.44, 0.06, wood),
  green = std(0x536a29, 0.79, 0, wood)
export function pond(root: Obj, env: Obj) {
  let floor = mesh(
    root,
    new T.PlaneGeometry(19, 14),
    new T.ShaderMaterial({
      uniforms: { t: time, mode: mood },
      vertexShader: vertex,
      fragmentShader: floorFrag,
    }),
    0,
    -1.137,
    1.77,
  )
  floor.rotation.x = -PI / 2
  floor.castShadow = false
  const target = new T.WebGLRenderTarget(832, 468, { type: T.HalfFloatType }),
    mirror = new T.PerspectiveCamera()
  const mirrorVP = new T.Matrix4(),
    rings = Array.from({ length: 16 }, () => new T.Vector4(0, 0, 0, 0))
  let water = mesh(
    root,
    new T.PlaneGeometry(18.1, 13.26),
    new T.ShaderMaterial({
      uniforms: {
        t: time,
        mode: mood,
        mirror: { value: target.texture },
        mirrorVP: { value: mirrorVP },
        rings: { value: rings },
      },
      vertexShader: vertex,
      fragmentShader: waterFrag,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0,
    1.98,
  )
  water.rotation.x = -PI / 2
  water.castShadow = false
  water.renderOrder = 2
  const g = group(root),
    bank = group(env)
  rock(bank, -2.21, -0.168, 3.36, 1.36, 0.93, 1.02)
  rock(bank, -3.4, -0.145, 3.72, 0.71, 0.58, 0.73)
  rock(bank, -1.57, -0.221, 3.96, 0.61, 0.48, 0.51)
  rock(bank, 5.98, -0.03, 2.26, 1.24, 1.04, 1.2)
  rock(bank, 5.28, -0.14, 3.11, 0.78, 0.68, 0.75)
  rock(bank, 5.22, -0.06, 1.49, 0.56, 0.71, 0.52)
  stoneLight(bank, 6.07, 0.83, 2.2, 0.94)
  stoneLight(bank, -4.11, 0.16, 3.09, 0.87)
  rock(bank, -4.06, -0.12, 3, 0.74, 0.43, 0.82)
  const end = V(4.79, 1.11, 2.18),
    start = V(5.88, 1.46, 2.18)
  stick(bank, bamboo, start, end, 0.156, 0.145, 24)
  stick(bank, bark, end, end.clone().add(V(-0.013, -0.004)), 0.123, 0.123, 24)
  for (let f of [0.16, 0.23, 0.8, 0.94]) {
    let a = start.clone().lerp(end, f)
    stick(bank, green, a, a.clone().add(V(-0.042, -0.013)), 0.164, 0.167, 18)
  }
  for (let z of [2.03, 2.33]) stick(bank, green, V(5.46, 0.08, z), V(5.46, 1.59, z), 0.072, 0.063)
  for (let i = 0; i < 4; i++) tor(bank, bark, 5.46, 1 + i * 0.044, 2.18, 0.231, 0.029)
  const stream = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: time },
    vertexShader: vertex,
    fragmentShader: `
 varying vec2 tex;uniform float t;${noiseGL}void main(){float a=noise(vec2(tex.x*14.,tex.y*8.-t*6.));gl_FragColor=vec4(vec3(.45,.76,.72)+1.74*smoothstep(.54,.82,a),.32+.52*a);}`,
  })
  let spring = mesh(
    root,
    surface(14, 28, (u, v) =>
      end
        .clone()
        .add(
          V(
            -0.014 - 0.42 * v + 0.071 * sin(u * TAU) * (1 - 0.54 * v),
            -1.13 * v * v - 0.039,
            0.083 * cos(u * TAU) * (1 - 0.54 * v),
          ),
        ),
    ),
    stream,
  )
  spring.renderOrder = 4
  spring.material.side = T.DoubleSide
  const copper = std(0xd68431, 0.39, 0.49, { emissive: 0xa84508, emissiveIntensity: 0.24 }),
    coinGold = std(0xffd558, 0.28, 0.39, { emissive: 0xffa612, emissiveIntensity: 0.42 })
  let coins = group(root)
  for (let i = 0; i < 419; i++) {
    let a = rnd(0, TAU),
      r = rnd(0.26, 6.94),
      x = r * sin(a) + 0.71,
      z = 2.84 + r * cos(a) * 0.69
    coin(coins, x, -0.745 + rnd(0.008, 0.056), z, rnd(0.05, 0.104), i % 3 ? copper : coinGold)
  }
  const bowl = group(g, 1.96, -0.75, 3.58)
  lathe(bowl, trim, 0, 0, 0, [
    [0.56, 0],
    [0.49, 0.14],
    [0.68, 0.21],
    [0.73, 0.29],
    [0.57, 0.27],
    [0.47, 0.21],
    [0, 0.21],
  ])
  for (let i = 0; i < 16; i++) {
    let a = group(bowl)
    a.rotation.y = (i * PI) / 8
    egg(a, trim, 0, 0.238, 0.64, 0.138, 0.072, 0.214, true).rotation.x = -0.53
  }
  for (let i = 0; i < 45; i++) {
    let a = rnd(0, TAU),
      r = rnd(0, 0.48)
    coin(coins, 1.96 + r * cos(a), rnd(-0.53, -0.45), 3.58 + r * sin(a), rnd(0.061, 0.11), coinGold)
  }
  bake(coins)
  coins.children.forEach((o) => (o.castShadow = false))
  for (let i = 0; i < 205; i++) {
    let x = rnd(-8, 8),
      z = rnd(-4, 7),
      r = rnd(0.081, 0.36)
    egg(g, granite, x, -0.78, z, r, 0.122, r * 0.86, true)
  }
  g.position.y = -0.377
  coins.position.y = -0.377
  bake(g)
  const padMap = paint(256, 256, (c) => {
    c.fillStyle = '#6b9f36'
    c.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 60; j++) {
      c.lineWidth = j % 5 ? 0.5 : 2
      c.strokeStyle = '#b4c74b'
      c.beginPath()
      c.moveTo(128, 128)
      c.lineTo(128 + 150 * sin((j * TAU) / 60), 128 + 150 * cos((j * TAU) / 60))
      c.stroke()
    }
  })
  const pad = std(0xa9c564, 0.52, 0, { map: padMap, side: T.DoubleSide })
  const flowerMap = paint(32, 128, (c) => {
    let g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#ff3478')
    g.addColorStop(0.52, '#ffb6d6')
    g.addColorStop(1, '#fff7e7')
    c.fillStyle = g
    c.fillRect(0, 0, 32, 128)
  })
  const pink = std(0xffffff, 0.6, 0, {
    map: flowerMap,
    side: T.DoubleSide,
    emissiveMap: flowerMap,
    emissive: 0xff7ea1,
    emissiveIntensity: 0.36,
  })
  let bouquets: T.Group[] = []
  for (let [x, z, s] of [
    [-3.72, 4.78, 1.09],
    [-1.13, 4.98, 0.83],
    [3.51, 4.36, 1.27],
    [4.24, 1.03, 0.85],
    [-5.07, 0.68, 1.24],
    [1.99, -2.01, 0.62],
    [-0.72, -1.2, 0.54],
    [6.14, -1.59, 0.94],
    [0.24, 6.48, 0.99],
  ]) {
    let bouquet = group(root, x, 0, z)
    bouquets.push(bouquet)
    bouquet.scale.setScalar(s)
    for (let j = 0; j < 9; j++) {
      let r = rnd(0.19, 0.53),
        a = j * 2.4,
        l = 0.41 + j * 0.091
      let geo = surface(30, 5, (u, v) =>
        V(sin(u * 6.06) * v * r, 0.027 * v + 0.042 * v * v * sin(6 * TAU * u) * r, cos(u * 6.06) * v * r),
      )
      let uv = geo.attributes.uv
      for (let i = 0; i < uv.count; i++) {
        let a = uv.getX(i) * 6.06,
          l = uv.getY(i) * 0.5
        uv.setXY(i, 0.5 + sin(a) * l, 0.5 + cos(a) * l)
      }
      mesh(bouquet, geo, pad, cos(a) * l, 0.028 + j * 0.004, sin(a) * l).rotation.y = a
    }
    stick(bouquet, green, V(0, -1.39), V(0, 0.263), 0.018)
    egg(bouquet, gold, 0, 0.31, 0, 0.102, 0.119, 0.102)
    for (let i = 0; i < 24; i++) {
      let a = i * 2.4,
        b = i / 24,
        geo = surface(6, 8, (u, v) => {
          let w = Math.pow(Math.max(0, sin(v * PI)), 0.78)
          return V(
            (u - 0.5) * 0.207 * w,
            v * (0.154 + 0.25 * b) + 0.068 * w * (2 * u - 1) ** 2,
            0.041 + v * (0.31 - 0.209 * b) + 0.061 * w,
          )
        })
      mesh(bouquet, geo, pink, 0, 0.229 + b * 0.038, 0).rotation.y = a
    }
    bake(bouquet)
  }
  const dropMat = basic(0xd5ffff)
  dropMat.color.multiplyScalar(1.91)
  let drops = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), dropMat, 215)
  root.add(drops)
  drops.frustumCulled = false
  const dust = Array.from({ length: drops.count }, () => [
    rnd(0, TAU),
    rnd(),
    rnd(0.01, 0.03),
    rnd(0.35, 1.5),
  ])
  const dummy = new T.Object3D()
  let glint = basic(0xffde73)
  glint.color.multiplyScalar(3.23)
  let sparkGeo = new T.Shape()
  for (let i = 0; i <= 8; i++) {
    let a = (i * PI) / 4,
      r = i % 2 ? 0.19 : 1
    if (!i) sparkGeo.moveTo(0, 1)
    else sparkGeo.lineTo(sin(a) * r, cos(a) * r)
  }
  let sparks = new T.InstancedMesh(new T.ShapeGeometry(sparkGeo), glint, 132)
  root.add(sparks)
  sparks.frustumCulled = false
  let glitter = Array.from({ length: 132 }, () => [rnd(-6, 6), rnd(-3, 6), rnd(0, TAU)])
  for (let [x, y, z, r, h, d] of [
    [8.71, -0.1, -3.11, 1.69, 0.72, 1.37],
    [7.15, -0.19, -2.99, 0.83, 0.79, 0.93],
    [-0.56, -0.41, -2.32, 1.16, 0.79, 0.69],
  ]) {
    rock(bank, x, y, z, r, h, d, false)
  }
  bake(bank)
  const smokeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { t: time },
    vertexShader: vertex,
    fragmentShader: `
 varying vec2 tex;uniform float t;${noiseGL}void main(){
  float y=tex.y,x=tex.x;
  float u=(x-.5+.093*sin(12.*y-1.51*t)+.087*sin(20.*y-2.21*t)+.22*(fb(tex*vec2(6.,9.)-vec2(0.,t*.84))-.5));
  float v=exp(-abs(u)*11.)*(1.-smoothstep(.08,1.,y));
  gl_FragColor=vec4(vec3(.91,.89,.87),v*.486);
 }`,
  })
  for (let i = 0; i < 4; i++) {
    let o = mesh(
      root,
      surface(12, 36, (u, v) => V((u - 0.5) * (0.58 + v * 1.88) + sin(v * 6 + i) * v * 0.46, 3.2 * v, 0)),
      smokeMat,
      incense.x + i * 0.117 - 0.23,
      3.18,
      incense.z,
    )
    o.rotation.y = i * 0.86
    o.castShadow = false
  }
  const plane = new T.Plane(V(0, 1, 0), -0.001)
  function reflect(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, scene: T.Scene) {
    mirror.copy(camera)
    mirror.position.y *= -1
    let dir = camera.getWorldDirection(V())
    dir.y *= -1
    mirror.up.set(0, -1, 0)
    mirror.lookAt(mirror.position.clone().add(dir))
    mirror.updateMatrixWorld()
    mirrorVP.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    root.visible = false
    renderer.clippingPlanes = [plane]
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    renderer.clippingPlanes = []
    root.visible = true
  }
  function animate(t: number, bob: T.Vector3, cast: number, hero: T.Vector3, idx: number) {
    bouquets.forEach((b, i) => {
      b.position.y = 0.012 * sin(i + t * 2)
      b.rotation.z = 0.013 * cos(i * 4 + t * 1.83)
    })
    for (let i = 0; i < 3; i++) {
      rings[i].set(spout.x, spout.z, 0.21 + ((t * 0.74 + i / 3) % 0.97), 0.65)
      rings[i + 3].set(bob.x, bob.z, 0.1 + ((t * 0.48 + i * 0.36) % 1.1), bob.y < 0.3 ? 0.64 : 0)
    }
    const dt = (cast - (cast < 0.309 ? 0.156 : cast < 0.41 ? 0.309 : cast < 0.82 ? 0.41 : 0.918)) * 6.5
    for (let i = 0; i < 3; i++)
      rings[6 + i].set(0.63, 2.32, dt * 1.57 - i * 0.197, dt > 0 ? Math.max(0, 1.4 - dt * 0.86) : 0)
    dust.forEach(([a, phase, s, r], i) => {
      let spring = i < 67,
        air = i > 145 && cast > 0.408 && cast < 0.863,
        q = spring ? (t * 2.51 + phase) % 1 : air ? (t * 1.3 + phase) % 1 : (dt - 0.18 * phase) * 1.41
      let R = (0.06 + q * 0.43) * r
      if (q < 0 || q > 1) dummy.scale.setScalar(0)
      else {
        dummy.position
          .copy(spring ? spout : air ? hero : V(0.63, 0, 2.32))
          .add(
            V(
              cos(a) * R * (spring ? 1 : 2.25),
              air ? 0.14 - 2.65 * q * q : q * (1 - q) * r * (spring ? 1.13 : 2.86),
              sin(a) * R,
            ),
          )
        dummy.scale.set(s, s * (air ? 2.8 : 1.37), s).multiplyScalar(1 - q * 0.69)
      }
      dummy.updateMatrix()
      drops.setMatrixAt(i, dummy.matrix)
    })
    drops.instanceMatrix.needsUpdate = true
    glitter.forEach(([x, z, a], i) => {
      let reveal = i < 76 && cast > 0.425 && cast < 0.843,
        q = (t * 0.69 + i / 59) % 1
      if (reveal)
        dummy.position.copy(hero).add(V(sin(a + t) * (0.92 + q * 0.67), q * 2.39 - 1.26, cos(a + t) * 0.81))
      else dummy.position.set(x, 0.028, z)
      let s =
        (reveal ? 0.064 : 0.018) *
        Math.max(0, sin(a + t * 3.29)) ** (reveal ? 4 : 9) *
        (reveal && (idx === 2 || idx === 4) ? 2 : 1)
      dummy.scale.set(s, s * 1.63, s)
      dummy.updateMatrix()
      sparks.setMatrixAt(i, dummy.matrix)
    })
    sparks.instanceMatrix.needsUpdate = true
  }
  return { water, reflect, animate, rings }
}
