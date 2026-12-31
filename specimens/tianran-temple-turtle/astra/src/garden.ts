import {
  T,
  V,
  PI,
  TAU,
  abs,
  sin,
  cos,
  rnd,
  group,
  mesh,
  egg,
  stick,
  std,
  bake,
  paint,
  surface,
  stone,
  bark,
  moss,
  granite,
  Obj,
} from './art'
export const time = { value: 0 },
  mood = { value: 0 }
export const noiseGL = `
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
}
float fb(vec2 p){return noise(p)*.53+noise(p*2.09)*.27+noise(p*4.08)*.135+noise(p*8.4)*.065;}
`
export const skyColors = [
  ['#ffefc8', '#639cc2', '#fff9d9'],
  ['#ffae67', '#653e61', '#ffda81'],
  ['#55668d', '#0c1635', '#ebfcff'],
]
export function sky(root: Obj) {
  let u = {
    t: time,
    mode: mood,
    low: { value: new T.Color() },
    high: { value: new T.Color() },
    sun: { value: new T.Color() },
  }
  let sky = mesh(
    root,
    new T.SphereGeometry(205, 48, 32),
    new T.ShaderMaterial({
      uniforms: u,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float t,mode;uniform vec3 low,high,sun;varying vec3 dir;${noiseGL}
  void main(){
    vec3 d=normalize(dir+1e-6);
    float y=max(d.y,0.);
    vec2 uv=d.xz/(y+.09)*1.24;
    vec3 sky=mix(low,high,smoothstep(.0,.58,y));
    float cloud=smoothstep(.40,.85,fb(uv*vec2(1.,2.7)+vec2(.021*t,0.)));
    sky=mix(sky,low,cloud*.73);
    float dist=length(d-normalize(vec3(-.376,.204,-1.)));
    sky+=sun*(.24*exp(-4.*dist)+.6*exp(-16.*dist)+1.5*(1.-smoothstep(.033,.035,dist)));
    if(mode>1.5){sky+=smoothstep(.996,1.,hash(floor(d.xy*400.)))*smoothstep(.1,.5,y)*.44;}
    gl_FragColor=vec4(sky,1.);
  }`,
    }),
  )
  sky.castShadow = false
  sky.frustumCulled = false
  sky.renderOrder = -100
  return (camera: T.Camera) => {
    sky.position.copy(camera.position)
    let colors = skyColors[mood.value]
    u.low.value.set(colors[0])
    u.high.value.set(colors[1])
    u.sun.value.set(colors[2])
  }
}
const hill = std(0xffffff, 1, 0, { vertexColors: true, side: T.DoubleSide })
const crag = std(0x66705c, 1, 0, stone),
  lichen = std(0x9ea542, 0.85, 0, stone)
export function rock(g: Obj, x: number, y: number, z: number, r: number, h: number, d: number, green = true) {
  let m = rnd() < 0.5 ? crag : granite
  let geo = new T.IcosahedronGeometry(1, 2),
    a = geo.attributes.position
  for (let i = 0; i < a.count; i++) {
    let X = a.getX(i),
      Y = a.getY(i),
      Z = a.getZ(i),
      k = 1 + 0.092 * sin(X * 5 + Z * 4) * cos(Y * 7) + 0.05 * sin(X * 14 - Y * 6)
    a.setXYZ(i, X * k, Math.min(Y * k, 0.79 + 0.036 * sin(X * 6 + Z)), Z * k)
  }
  geo.computeVertexNormals()
  let o = mesh(g, geo, m, x, y, z)
  o.scale.set(r, h, d)
  o.rotation.y = rnd(-0.36, 0.36)
  if (green) {
    let b = mesh(g, geo, moss, x, y + h * 0.32, z)
    b.scale.set(r * 0.958, h * 0.68, d * 0.955)
    b.rotation.y = o.rotation.y
    for (let j = 0; j < 11; j++) {
      let a = rnd(0, TAU),
        s = rnd(0.05, 0.125)
      egg(
        g,
        j % 4 ? moss : lichen,
        x + 0.71 * r * cos(a),
        y + h * rnd(0.59, 0.68),
        z + 0.66 * d * sin(a),
        r * s,
        h * 0.061,
        d * s,
        true,
      )
    }
  }
}
function spray(golden: boolean) {
  const map = paint(512, 512, (c) => {
    for (let j = 0; j < (golden ? 690 : 1100); j++) {
      let a = rnd(0, TAU),
        r = Math.sqrt(rnd()),
        x = 255 + 238 * r * cos(a),
        y = 249 + 190 * r * sin(a)
      if (r > 0.66 + 0.15 * cos(7 * a) + rnd(0.02, 0.31)) continue
      c.save()
      c.translate(x, y)
      c.rotate(rnd(-1.6, 1.6))
      let b = rnd(136, 255) | 0
      c.fillStyle = 'rgb(' + [b, b, b].join(',') + ')'
      c.beginPath()
      if (golden) {
        c.moveTo(0, -13)
        c.lineTo(11, 9)
        c.quadraticCurveTo(0, 16, -12, 10)
        c.closePath()
      } else c.ellipse(0, 0, 5, 29, 0.46, 0, TAU)
      c.fill()
      c.restore()
    }
  })
  return std(0xffffff, 0.83, 0, {
    map,
    alphaTest: 0.41,
    vertexColors: true,
    side: T.DoubleSide,
    emissive: golden ? 0xffab0b : 0x182b12,
    emissiveIntensity: golden ? 0.14 : 0.08,
  })
}
const yellow = spray(true),
  pine = spray(false)
function bunch(g: Obj, p: T.Vector3, r: number, ginkgo: boolean) {
  let geo = new T.PlaneGeometry(r * 2, r * (ginkgo ? 1.6 : 0.95)),
    col = new T.Color(
      ginkgo
        ? [0xffc009, 0xffe238, 0xff9e06, 0xffdf19, 0xf99703][Math.floor(rnd(0, 5))]
        : [0x245548, 0x274939, 0x477049, 0x7f913b][Math.floor(rnd(0, 4))],
    )
  let colors = new Float32Array(12)
  for (let j = 0; j < 4; j++)
    col
      .clone()
      .multiplyScalar(j < 2 ? 1.38 : 0.61)
      .toArray(colors, j * 3)
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  let o = mesh(g, geo, ginkgo ? yellow : pine, p.x, p.y, p.z)
  o.rotation.set(rnd(-1.2, 0.03), rnd(-1.4, 1.4), rnd(-0.39, 0.39))
  o.updateMatrix()
  // Orient foliage normals upward for a softly lit, continuous crown.
  let n = V(0.12, 1, 0.27).applyQuaternion(o.quaternion.clone().invert())
  for (let i = 0; i < 4; i++) geo.attributes.normal.setXYZ(i, n.x, n.y, n.z)
}
function tree(g: Obj, x: number, y: number, z: number, S: number, ginkgo = false) {
  let a = group(g, x, y, z)
  a.scale.setScalar(S)
  let count = ginkgo ? 9 : 5,
    pts = [
      V(),
      V(-0.3, 1.75, 0.12),
      V(0.09, 3.31, 0.3),
      V(-0.37, 5, 0.15),
      V(-0.1, 6.3, 0),
      V(-0.48, 7, 0.13),
    ]
  const f = ginkgo ? 1 : 0.54
  for (let i = 0; i < 5; i++) {
    stick(a, bark, pts[i], pts[i + 1], f * (0.57 - 0.098 * i), f * (0.57 - 0.098 * (i + 1)), 11)
    if (ginkgo)
      for (let j = 0; j < 9; j++) {
        let A = (j * TAU) / 9
        stick(
          a,
          bark,
          pts[i].clone().add(V(0.5 - 0.095 * i, 0, 0).applyAxisAngle(V(0, 1), A)),
          pts[i + 1].clone().add(V(0.41 - 0.095 * i, 0, 0).applyAxisAngle(V(0, 1), A)),
          0.104 - 0.017 * i,
          0.086 - 0.016 * i,
          5,
        )
      }
  }
  for (let i = 0; i < count; i++) {
    let j = 1 + Math.floor((4 * i) / count),
      p = pts[j],
      h = 3.08 + (i * 3.53) / count,
      A = i * 2.4 + 2.95
    let d = V(cos(A), 0, sin(A)),
      b = d
        .clone()
        .multiplyScalar(1.36)
        .add(V(0, h + 0.19)),
      e = d
        .clone()
        .multiplyScalar(2.9 - i / count)
        .add(V(0, h + 0.51))
    stick(a, bark, p, b, 0.253 * f, 0.159 * f)
    stick(a, bark, b, e, 0.17 * f, 0.076 * f)
    for (let k = -1; k <= 1; k++) {
      let end = e.clone().add(V(1.14 * cos(A + k), rnd(0.28, 1.66), 1.14 * sin(A + k)))
      stick(a, bark, e, end, 0.088 * f, 0.024 * f)
      for (let m = 0; m < (ginkgo ? 22 : 6); m++) {
        let v = end.clone().add(V(rnd(-1, 1), rnd(-0.5, 0.39), rnd(-0.92, 0.91)))
        if (ginkgo && x > 0) v.x = Math.max(-3.74, v.x)
        bunch(a, v, ginkgo ? rnd(0.69, 1.32) : rnd(0.89, 1.35), ginkgo)
      }
    }
  }
  for (let i = 0; i < 23; i++) bunch(a, V(rnd(-1.25, 1.25), rnd(6.65, 7.62), rnd(-0.76, 0.76)), 1.32, ginkgo)
  if (ginkgo)
    for (let j = 0; j < 12; j++) stick(a, bark, V(0, 0.89), V(1.46 * cos(j), 0, 1.46 * sin(j)), 0.331, 0.114)
}
function bankSedges(parent: Obj) {
  // Arching blades, new bamboo shoots and flowering rushes in the damp seams.
  const g = group(parent),
    fresh = std(0x829731, 0.83, 0, { side: T.DoubleSide }),
    shade = std(0x325c24, 0.78, 0, { side: T.DoubleSide }),
    tips = std(0xe0b867)
  for (let [x, y, z, r] of [
    [-3.55, 0.281, 3.32, 0.74],
    [-2.89, 0.22, 4.12, 0.62],
    [-1.32, 0.13, 3.23, 0.54],
    [4.89, 0.056, 3.48, 0.83],
    [5.45, 0.39, 2.54, 1.02],
    [6.63, 0.32, 2.65, 1.44],
    [6.37, 0.34, 0.45, 1.3],
    [-6.67, 0.2, 0.46, 1.1],
    [-6.29, 0.21, 2.86, 1.03],
    [7.28, 0.38, 4.43, 0.95],
    [-4.37, 0.12, -3.05, 0.89],
    [2.8, 0.14, -3.13, 0.84],
    [6.32, 0.12, -3.38, 1],
  ]) {
    for (let j = 0; j < 46; j++) {
      let a = rnd(0, TAU),
        h = rnd(0.25, 0.96) * r,
        b = rnd(0.12, 0.69) * r,
        base = rnd(0, 0.256),
        w = rnd(0.012, 0.032) * r
      let leaf = surface(1, 6, (u, v) =>
        V(base + b * v * v, h * v * (1 - 0.38 * v), w * (2 * u - 1) * (1 - v)),
      )
      mesh(g, leaf, j % 3 ? shade : fresh, x, y - 0.09, z).rotation.y = a
      if (j % 14 === 0) {
        let end = V(x + 0.21 * cos(a), y + 0.79 * r, z + 0.21 * sin(a))
        stick(g, shade, V(x, y, z), end, 0.012, 0.007, 4)
        egg(g, tips, end.x, end.y, end.z, 0.021, 0.083, 0.021, true)
      }
    }
  }
  bake(g)
}

export function garden(root: Obj) {
  let g = group(root),
    bg = group(root)
  for (let j = 0; j < 5; j++) {
    const radius = [31, 45, 62, 81, 108][j],
      h = [7, 10, 15, 19, 21][j],
      phase = j * 7.8 + 2
    function ridge(u: number) {
      let a = u * TAU
      return (
        (j === 0 ? 0.33 : 1) *
          h *
          (0.84 +
            0.27 * sin(5 * a + phase) +
            0.14 * cos(12 * a - phase) +
            0.056 * sin(23 * a + phase) +
            0.018 * sin(63 * a) +
            0.009 * cos(97 * a)) -
        (j < 2 ? 5 : 1)
      )
    }
    let geo = surface(580, 18, (u, v) => {
      let A = u * TAU,
        r = radius + (v - 1) * (j ? 14 : 10) + 1.4 * sin(23 * A + phase + v * 2) + 0.61 * sin(71 * A + v)
      return V(r * cos(A), -4 + (ridge(u) + 4) * v + 0.37 * sin(508 * A + v * 2), r * sin(A))
    })
    let colors: number[] = [],
      color = new T.Color([0x295142, 0x345958, 0x375666, 0x406073, 0x516e82][j])
    for (let i = 0; i < geo.attributes.position.count; i++)
      color
        .clone()
        .multiplyScalar(rnd(0.63, 1.25))
        .toArray(colors, i * 3)
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    mesh(bg, geo, hill)
    for (let i = 0; i < 640; i++) {
      let u = rnd(),
        A = u * TAU,
        r = radius + 1.4 * sin(23 * A + phase + 2) + 0.61 * sin(71 * A + 1),
        s = rnd(0.17, 0.55)
      const t = new T.ConeGeometry(s * 0.54, s * 2.75, 4, 1, true)
      t.setAttribute(
        'color',
        new T.Float32BufferAttribute(
          Array.from({ length: t.attributes.position.count }, () => color.toArray()).flat(),
          3,
        ),
      )
      mesh(bg, t, hill, r * cos(A), ridge(u) + 0.23, r * sin(A))
    }
  }
  mesh(bg, new T.PlaneGeometry(300, 300), std(0x9fc7cc, 0.31, 0.22), 0, -2.15).rotation.x = -PI / 2
  // The river bends between the near foothills and the second ridge.
  const river = new T.ShaderMaterial({
    uniforms: { t: time, mode: mood },
    side: T.DoubleSide,
    vertexShader: `varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float t,mode;varying vec3 w;${noiseGL}
 void main(){
 float r=fb(vec2(w.x*.6,w.z*5.-t*.44));
 float s=exp(-.034*abs(w.x+18.))*smoothstep(.39,.68,r);
 vec3 c=mode<.5?vec3(.47,.7,.71):mode<1.5?vec3(.55,.24,.12):vec3(.05,.09,.19);
 gl_FragColor=vec4(c+s*(mode<.5?vec3(1.,.88,.42):mode<1.5?vec3(1.,.42,.08):vec3(.12,.23,.34)),1.);
 }`,
  })
  mesh(
    root,
    surface(161, 8, (u, v) => {
      let x = (u - 0.5) * 108
      return V(x, 1.36, -35 - 3.9 * sin(x * 0.15) - 13 * v)
    }),
    river,
  ).castShadow = false
  bake(bg)
  bg.children.forEach((o) => (o.castShadow = false))
  for (let j of [-1, 1]) {
    for (let i = 0; i < 28; i++) {
      let x = rnd(13, 24),
        z = rnd(-25, 11)
      rock(g, j * x, (x - 14) * 0.43 - 2, z, rnd(3, 6), rnd(2, 5), rnd(3.7, 6.2), false)
      if (i % 2 === 0)
        tree(g, (x + (z < -5 ? 4.5 : 1.9)) * j, (x - 14) * 0.43, z, rnd(0.62, 1.39) * (z < -10 && j === -1 ? 0.62 : 1))
    }
    for (let i = 0; i < 10; i++) tree(g, rnd(2, 13) * j, 1.1, rnd(-24, -20.8), rnd(0.47, 0.96))
  }
  tree(g, 8.8, 0.48, -3.73, 1.23, true)
  tree(g, -15.77, 0.46, -4.81, 0.96, true)
  tree(g, -14.72, 0.43, 2.32, 0.85)
  tree(g, 16.84, 1.3, -7.5, 1.3)
  for (let j of [-1, 1]) {
    for (let i = 0; i < 12; i++)
      rock(g, j * rnd(7.23, 9.12), 0.06, rnd(0, 8), rnd(0.6, 1.52), rnd(0.63, 1.35), rnd(0.52, 1.31))
    for (let i = 0; i < 7; i++)
      rock(g, j * rnd(2.49, 8.2), -0.177, rnd(-4.1, -3.47), rnd(0.5, 1.21), rnd(0.3, 0.89), rnd(0.5, 1.02))
  }
  for (let j = 0; j < 60; j++) {
    let x = rnd(-18, 18),
      z = rnd(12.2, 21)
    if (abs(x) > 3.2) {
      rock(g, x, -1.69, z, rnd(1.55, 3.17), rnd(1.51, 3.12), rnd(1.38, 3.27), false)
      if (j % 3 === 0) tree(g, x, -0.59, z + 6.5, rnd(0.37, 0.91))
    }
  }
  for (let i = 0; i < 21; i++)
    rock(g, rnd(-14, 14), -0.85, rnd(8.19, 8.72), rnd(0.74, 1.37), rnd(0.72, 1.24), rnd(0.48, 0.95))
  bake(g)
  bankSedges(root)
  const mist = new T.ShaderMaterial({
    uniforms: { t: time, mode: mood },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float t,mode;varying vec2 v;${noiseGL}
 void main(){
  float n=fb(vec2(v.x*8.-t*.034,v.y*2.5));
  float a=smoothstep(.28,.63,n)*(.5-.5*cos(6.283*v.y));
  gl_FragColor=vec4(mode<.5?vec3(.81,.93,.97):mode<1.5?vec3(.87,.39,.15):vec3(.12,.18,.27),a*.53);
 }`,
  })
  for (let i = 0; i < 5; i++) {
    let o = mesh(root, new T.PlaneGeometry(155, 4 + i * 0.59), mist, 0, 4 + i * 1.83, -26 - i * 9)
    o.castShadow = false
  }
  const leafGeo = new T.CircleGeometry(0.081, 8, 0.78, PI / 2),
    golden = std(0xffba04, 0.68, 0, { side: T.DoubleSide, emissive: 0xff9800, emissiveIntensity: 0.39 })
  const leaves = new T.InstancedMesh(leafGeo, golden, 235)
  root.add(leaves)
  leaves.frustumCulled = false
  let seeds = Array.from({ length: leaves.count }, () => [
    rnd(-10, 9),
    rnd(0, 13),
    rnd(-7, 8),
    rnd(0.51, 1.31),
  ])
  let dummy = new T.Object3D()
  return (t: number) => {
    seeds.forEach(([x, y, z, s], i) => {
      let floating = i < 101
      dummy.position.set(
        x + sin(i + t * s) * 0.68,
        floating ? 0.027 + 0.011 * sin(i + t * 2) : 13 - ((13 - y + t * s) % 13),
        z + cos(t * s * 0.9 + i) * 0.68,
      )
      dummy.rotation.set(floating ? -PI / 2 : t + i, floating ? 0.21 : sin(t + 0.31 * i), t * 0.7 + i)
      dummy.scale.setScalar(s * 1.06)
      dummy.updateMatrix()
      leaves.setMatrixAt(i, dummy.matrix)
    })
    leaves.instanceMatrix.needsUpdate = true
  }
}
