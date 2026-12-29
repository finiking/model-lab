import * as T from 'three'
import {
  V,
  PI,
  tau,
  abs,
  cos,
  sin,
  max,
  smooth,
  mix,
  rng,
  geo,
  material,
  make,
  glow,
  group,
  stroke,
  Batch,
  plain,
  sphere,
  cone,
  time,
  mood,
  surge,
  Pt,
  ribbon,
  glslNoise,
} from './art'
const ivory = material(0xffedb2, { roughness: 0.36, emissive: 0xd1934e, emissiveIntensity: 0.15 })
const gild = material(0xffc454, {
  roughness: 0.33,
  metalness: 0.41,
  emissive: 0xff9b20,
  emissiveIntensity: 0.32,
})
const jade = material(0x16817c, {
  metalness: 0.19,
  roughness: 0.34,
  emissive: 0x073832,
  emissiveIntensity: 0.47,
})
const aquamarine = material(0x52ded2, {
  roughness: 0.24,
  metalness: 0.24,
  emissive: 0x0ebfaf,
  emissiveIntensity: 0.22,
})
const dark = material(0x093238, { roughness: 0.52 })
const amber = material(0xffc13c, { emissive: 0xff9813, emissiveIntensity: 3 })
const wire = material(0xffdc73, { emissive: 0xff9c19, emissiveIntensity: 1.12 })
const white = 0xffffff
// Small pebbled scales on the cheek and limbs, lit against the gold ridges.
jade.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec2 filigree;\n' +
    s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nfiligree=uv;')
  s.fragmentShader =
    'varying vec2 filigree;\n' +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `
 vec2 sc=filigree*vec2(27.,15.);
 float cell=length(fract(vec2(sc.x+floor(sc.y)*.5,sc.y))-.5);
 diffuseColor.rgb*=.82+.21*smoothstep(.18,.44,cell);
 diffuseColor.rgb+=vec3(.027,.083,.045)*(1.-smoothstep(.0,.093,abs(cell-.413)));
 `,
    )
}
function scaledBody(o: T.Object3D) {
  const m = material(white, { metalness: 0.32, roughness: 0.314, side: T.DoubleSide })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { t: time, surge, mood })
    shader.vertexShader =
      'varying vec2 dragonUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n dragonUV=uv;')
    shader.fragmentShader =
      'uniform float surge,t,mood;varying vec2 dragonUV;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 vec2 st=vec2(dragonUV.x*16.,dragonUV.y*88.);
 float v=st.y;
 vec2 a=vec2(fract(st.x)-.5,fract(v)),b=vec2(fract(st.x+.5)-.5,fract(v+.5));
 // Offset rows of convex shell edges, with a contrasting rim
 float z1=fract(a.y+1.35*a.x*a.x),z2=fract(b.y+1.35*b.x*b.x);
 vec2 tile=z1<z2?a:b;
 float edge=min(z1,z2);
 float line=1.-smoothstep(.009,.048,edge);
 float h=abs(dragonUV.x-.5);
 vec3 scale=mix(vec3(.008,.092,.106),vec3(.021,.54,.422),1.-smoothstep(.02,.55,edge));
 scale=mix(scale,vec3(.017,.175,.334),.5+.48*sin(21.*dragonUV.x+4.*dragonUV.y+.45*t));
 scale*=1.65-.77*abs(tile.x);
 float gleam=pow(max(0.,1.-abs(tile.x)*2.),3.)*(1.-smoothstep(.15,.5,edge));
 scale+=gleam*vec3(.18,.39,.21);
 vec3 burnish=vec3(1.,.58,.105);
 float band=1.-smoothstep(.006,.016,abs(h-.176));
 vec3 top=mix(scale,burnish,line*.78+band*.39);
 float plate=fract(v*.73+.27*cos(h*13.));
 vec3 belly=mix(vec3(.35,.115,.014),vec3(1.,.716,.253),smoothstep(.0,.15,plate))*(1.-.37*plate);
 vec3 skin=mix(belly,top,smoothstep(.141,.148,h));
 diffuseColor.rgb=skin;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
 totalEmissiveRadiance+=skin*(.15+.22*surge+.13*mood)+vec3(.38,.16,.028)*(band+.23*line);
 `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 normal=normalize(normal+vec3(tile.x*.16,edge*.18,0.)+1.e-6);`,
        )
  }
  const n = 64 * 4,
    k = 40
  let idx: number[] = [],
    uv: number[] = [],
    v: number[] = []
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= k; j++) {
      v.push(0, 0, 0)
      uv.push(j / k, i / n)
      if (i * j) {
        let a = i * (k + 1) + j,
          b = a - k - 1
        idx.push(b - 1, b, a, b - 1, a, a - 1)
      }
    }
  let g = geo(v, idx, uv),
    mesh = make(o, g, m, false)
  mesh.frustumCulled = false
  const pos = g.getAttribute('position'),
    norm = g.getAttribute('normal')
  return (frames: Frame[]) => {
    for (let i = 0; i <= n; i++) {
      let { x, y, p, r } = frames[i]
      for (let j = 0; j <= k; j++) {
        let a = (tau * j) / k,
          s = sin(a),
          c = cos(a),
          ix = i * (k + 1) + j
        let l = x.x * s + y.x * c,
          b = x.y * s + y.y * c,
          d = x.z * s + y.z * c
        pos.setXYZ(ix, p.x + r * l, p.y + r * b, p.z + r * d)
        norm.setXYZ(ix, l, b, d)
      }
    }
    norm.needsUpdate = pos.needsUpdate = true
  }
}
function dragonHead(o: T.Group) {
  let b = new Batch(o)
  b.ball(jade, white, 0, 0.01, -0.18, 0.91, 0.88, 1.15, 0.02)
  b.ball(aquamarine, 0xb4d3cd, 0, 0.14, 0.37, 0.72, 0.57, 0.84, -0.1)
  b.ball(jade, white, 0, -0.059, 1.12, 0.51, 0.365, 0.94, 0.13)
  b.ball(dark, white, 0, -0.391, 1.2, 0.513, 0.163, 0.905, 0.032)
  b.ball(ivory, 0xead6af, 0, -0.535, 1.07, 0.463, 0.199, 0.981, 0.091)
  b.ball(jade, 0xb7dcce, 0, -0.102, 1.929, 0.52, 0.317, 0.42)
  b.ball(gild, white, 0, -0.231, 2.17, 0.36, 0.107, 0.14)
  stroke(
    o,
    gild,
    [
      [0, 0.56, 0.47],
      [0, 0.331, 0.89],
      [0, 0.287, 1.39],
      [0, 0.19, 1.84],
      [0, 0.094, 2.21],
    ],
    0.094,
    0.34,
  )
  const whiskers: T.Mesh[] = [],
    vents: T.Sprite[] = []
  for (let s of [-1, 1]) {
    b.ball(jade, white, 0.533 * s, -0.223, 0.396, 0.373, 0.397, 0.546, -0.18)
    b.ball(dark, white, 0.573 * s, 0.243, 0.635, 0.331, 0.254, 0.39, 0.27, s * 0.3)
    b.ball(amber, white, 0.651 * s, 0.252, 0.809, 0.213, 0.182, 0.216)
    b.ball(plain, 0x361107, 0.749 * s, 0.263, 0.958, 0.047, 0.131, 0.057)
    b.ball(amber, white, 0.758 * s, 0.317, 1.003, 0.031)
    glow(o, 0.723 * s, 0.28, 0.9, 0.93, 0xff900d, 0.74)
    // Calligraphic brow sweeps back into the cheek crest
    stroke(
      o,
      gild,
      [
        [s * 0.235, 0.428, 1.147],
        [s * 0.527, 0.452, 0.905],
        [s * 0.795, 0.55, 0.638],
        [s * 0.96, 0.71, 0.18],
        [s * 1.18, 0.833, -0.66],
      ],
      0.139,
      0.01,
    )
    stroke(
      o,
      dark,
      [
        [s * 0.329, 0.37, 1.09],
        [s * 0.61, 0.387, 0.91],
        [s * 0.837, 0.44, 0.64],
        [s * 1.01, 0.53, 0.14],
      ],
      0.066,
    )
    stroke(
      o,
      ivory,
      [
        [s * 0.37, 0.238, 0.994],
        [s * 0.652, 0.075, 0.941],
        [s * 0.841, 0.096, 0.67],
        [s * 0.95, 0.29, 0.12],
      ],
      0.061,
    )
    b.ball(gild, white, s * 0.314, 0.052, 2.036, 0.22, 0.171, 0.201)
    b.ball(dark, white, s * 0.359, 0.126, 2.151, 0.119, 0.079, 0.101, 0.15)
    vents.push(glow(o, s * 0.393, 0.126, 2.24, 0.58, 0xffbf38, 0.35))
    stroke(
      o,
      gild,
      [
        [s * 0.14, -0.288, 2.232],
        [s * 0.422, -0.27, 2.1],
        [s * 0.485, -0.237, 1.58],
        [s * 0.514, -0.15, 1.024],
        [s * 0.68, -0.134, 0.493],
        [s * 1.06, 0.021, -0.14],
      ],
      0.073,
      0.42,
    )
    stroke(
      o,
      ivory,
      [
        [s * 0.427, -0.223, 1.89],
        [s * 0.454, -0.404, 1.887],
        [s * 0.429, -0.591, 1.82],
      ],
      0.089,
    )
    for (let j = 0; j < 5; j++)
      b.rod(
        ivory,
        white,
        V(s * 0.471, -0.266, 1.59 - j * 0.154),
        V(s * 0.471, -0.432, 1.54 - j * 0.154),
        0.056,
        0.056,
        cone,
      )
    for (let j = 0; j < 5; j++) {
      let y = 0.307 - j * 0.207
      stroke(
        o,
        j % 2 ? jade : aquamarine,
        [
          [s * 0.706, y, 0.451],
          [s * 0.989, y + 0.05, -0.07],
          [s * 1.12, y + 0.19, -0.403],
          [s * (1.39 - 0.088 * j), y + 0.21 - 0.16 * j, -1.43],
        ],
        0.142,
      )
      stroke(
        o,
        gild,
        [
          [s * 0.87, y + 0.016, 0.21],
          [s * 1.09, y + 0.128, -0.237],
          [s * 1.28, y + 0.25 - 0.14 * j, -0.96],
        ],
        0.042,
      )
    }
    // Gilded branched stag antlers
    stroke(
      o,
      gild,
      [
        [s * 0.54, 0.55, -0.21],
        [s * 0.817, 0.96, -0.54],
        [s * 0.86, 1.32, -1.024],
        [s * 1.139, 1.55, -1.62],
        [s * 1.45, 1.91, -2.12],
        [s * 1.67, 2.48, -2.51],
      ],
      0.179,
      0.022,
      28,
      12,
    )
    stroke(
      o,
      gild,
      [
        [s * 0.804, 1.049, -0.62],
        [s * 0.674, 1.447, -0.8],
        [s * 0.59, 1.689, -1.13],
        [s * 0.639, 1.987, -1.54],
      ],
      0.126,
    )
    stroke(
      o,
      gild,
      [
        [s * 1.01, 1.47, -1.39],
        [s * 1.43, 1.623, -1.55],
        [s * 1.72, 1.73, -1.816],
        [s * 2.013, 1.97, -1.916],
      ],
      0.103,
    )
    stroke(
      o,
      gild,
      [
        [s * 1.31, 1.74, -1.883],
        [s * 1.16, 2.03, -2.117],
        [s * 1.28, 2.48, -2.39],
      ],
      0.08,
    )
    for (let j = 0; j < 4; j++)
      b.ball(
        gild,
        white,
        s * (0.536 + 0.064 * j),
        0.633 + 0.081 * j,
        -0.25 - 0.071 * j,
        0.203 - j * 0.015,
        0.098,
        0.176,
      )
    stroke(
      o,
      dark,
      [
        [s * 0.683, 0.412, -0.36],
        [s * 1.16, 0.65, -0.61],
        [s * 1.43, 1.01, -1.25],
      ],
      0.246,
      0.016,
      15,
      8,
      0.46,
    )
    for (let j = 0; j < 7; j++) {
      let x = 0.11 + j * 0.122
      stroke(
        o,
        j % 2 ? gild : ivory,
        [
          [s * x, -0.479, 0.95 - j * 0.064],
          [s * (x + 0.1), -0.86, 0.644 - j * 0.087],
          [s * (x + 0.14), -1.011 - 0.07 * cos(j), 0.284 - j * 0.099],
          [s * (x + 0.25), -1.63 + 0.119 * j, -0.044 - j * 0.19],
        ],
        0.091,
      )
    }
    for (let j = 0; j < 7; j++) {
      let a = 0.53 + j * 0.41
      let x = s * 0.79 * sin(a),
        y = 0.79 * cos(a)
      stroke(
        o,
        j % 2 ? gild : jade,
        [
          [x * 0.87, y * 0.96, 0],
          [1.3 * x, 1.38 * y, -0.56],
          [1.44 * x, 1.72 * y, -1.04],
          [1.7 * x, 1.9 * y + 0.19, -1.38],
          [1.46 * x, 1.8 * y + 0.38, -2.13],
        ],
        0.163,
        0.018,
        16,
        7,
      )
    }
    for (let j = 0; j < 2; j++) {
      let mesh = stroke(
        o,
        j ? ivory : wire,
        [
          [0, 0, 0],
          [0, 0, 1],
          [0, 0, 2],
        ],
        0.038,
        0.04,
        48,
        6,
      )
      mesh.frustumCulled = false
      whiskers.push(mesh)
    }
  }
  for (let i = -2; i <= 2; i++) {
    let x = i * 0.192
    stroke(
      o,
      i % 2 ? gild : aquamarine,
      [
        [x, 0.599, 0.54],
        [x * 1.39, 0.9, 0.121],
        [x * 1.35, 1.13, -0.353],
        [x * 1.39, 1.48, -0.62],
        [x, 1.72, -1.37],
      ],
      0.151,
    )
  }
  b.ball(gild, white, 0, 0.717, 0.438, 0.186, 0.12, 0.199)
  b.ball(amber, white, 0, 0.794, 0.507, 0.109, 0.063, 0.128)
  b.flush(false)
  return (t: number) => {
    whiskers.forEach((mesh, i) => {
      let s = i < 2 ? -1 : 1,
        j = i % 2,
        f = sin(t * 1.6 + i)
      let pts = [
        V(0.37 * s, -0.149, 2.12),
        V(0.84 * s, -0.23 - j * 0.29, 2.37),
        V(1.54 * s, -0.12 + f * 0.16 - j * 0.68, 2.29),
        V(2.06 * s, 0.37 + f * 0.27 - j * 1.5, 1.64),
        V(2.41 * s, 0.63 + f * 0.42 - j * 1.92, 0.51),
        V(2.75 * s, 0.467 + sin(t * 2 + i) * 0.32 - j * 1.7, -0.45),
        V(3.03 * s, 0.88 + 0.53 * f - j * 1.68, -1.35),
      ]
      let g = ribbon(new T.CatmullRomCurve3(pts), (u) => (j ? 0.026 : 0.041) * (1 - 0.91 * u), 48, 6)
      for (let a of ['position', 'normal']) {
        let attr = mesh.geometry.getAttribute(a)
        attr.array.set(g.getAttribute(a).array)
        attr.needsUpdate = true
      }
      g.dispose()
    })
    vents.forEach((v) => (v.material.opacity = 0.37 + 0.19 * sin(t * 2.3)))
  }
}
type Frame = { p: T.Vector3; x: T.Vector3; y: T.Vector3; q: T.Quaternion; r: number }
function leg(parent: T.Object3D, s: number, back: boolean) {
  let root = group(parent),
    b = new Batch(root),
    k = back ? -1 : 1
  b.ball(jade, white, 0.77 * s, -0.24, 0, 0.396, 0.405, 0.48)
  b.rod(jade, white, V(0.75 * s, -0.19, 0), V(1.28 * s, -0.83, -0.45 * k), 0.325)
  b.ball(gild, white, 1.248 * s, -0.83, -0.44 * k, 0.288, 0.26, 0.31)
  for (let i = 0; i < 3; i++)
    stroke(
      root,
      i % 2 ? gild : aquamarine,
      [
        [1.24 * s, -0.7 + i * 0.08, -0.28 * k],
        [1.53 * s, -0.61 + i * 0.13, -0.79],
        [1.74 * s, -0.54 + i * 0.226, -1.25],
      ],
      0.106,
    )
  b.flush(false)
  let wrist = group(root, 1.27 * s, -0.82, -0.45 * k),
    h = new Batch(wrist)
  h.rod(jade, white, V(), V(0.38 * s, -0.69, 0.77), 0.209)
  h.ball(jade, white, 0.395 * s, -0.71, 0.74, 0.277, 0.21, 0.309)
  for (let j = 1; j < 5; j++) {
    let f = j / 6
    h.ball(j % 2 ? gild : aquamarine, white, 0.39 * f * s, -0.69 * f, 0.76 * f, 0.214, 0.115, 0.181, 0.76)
  }
  for (let j = -1; j <= 2; j++) {
    let p = (0.36 + 0.119 * j) * s,
      a = (0.42 + j * 0.258) * s
    stroke(
      wrist,
      jade,
      [
        [p, -0.721, 0.82],
        [a, -0.872, 1.06],
        [a * 1.16, -0.967, 1.167],
      ],
      0.111,
      0.66,
      9,
    )
    stroke(
      wrist,
      ivory,
      [
        [a * 1.15, -0.94, 1.15],
        [a * 1.22, -1.05, 1.2],
        [a * 1.2, -1.28, 1.196],
      ],
      0.081,
      0.01,
      10,
    )
  }
  h.flush(false)
  return (f: Frame, t: number) => {
    root.position.copy(f.p)
    root.quaternion.copy(f.q)
    root.rotateZ(0.17 * sin(t + s) * s)
    root.scale.setScalar(f.r * 1.36)
    wrist.rotation.x = 0.24 * sin(t * 1.4 + s)
  }
}
function aura(o: T.Object3D) {
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { t: time, surge },
    vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 u;uniform float t,surge;${glslNoise}
 void main(){
 float f=fbm(vec2(u.y*8.-t*.6,u.x*2.));
 float a=(.28+.42*surge)*sin(3.14159*u.y)*smoothstep(.28,.75,f);
 gl_FragColor=vec4(mix(vec3(.46,.97,1.),vec3(1.,.69,.17),u.x),a);}`,
  })
  let rings: T.Mesh[] = []
  for (let i = 0; i < 8; i++) {
    let p: Pt[] = []
    for (let j = 0; j < 17; j++) {
      let a = j * 0.422
      p.push([cos(a) * 1.48, 0.29 * sin(a * 2) + a * 0.162 - 1.07, sin(a) * 1.45])
    }
    rings.push(stroke(o, m, p, 0.089, 0.12, 50, 6, 0.4))
  }
  return (frames: Frame[], t: number) => {
    rings.forEach((r, i) => {
      const f = frames[[3, 7, 11, 16, 28, 33, 37, 48][i] * 4]
      r.position.copy(f.p)
      r.quaternion.copy(f.q)
      r.rotateX(1.15)
      r.rotateY(t * 0.82 + i)
      r.scale.setScalar(f.r * (1.61 + 0.47 * surge.value))
    })
  }
}
export function dragon(scene: T.Scene) {
  const root = group(scene),
    head = group(root),
    face = dragonHead(head),
    body = scaledBody(root),
    wind = aura(root)
  const legs = [leg(root, 1, false), leg(root, -1, false), leg(root, 1, true), leg(root, -1, true)]
  const fin = ribbon(
    new T.CatmullRomCurve3([V(0, -0.12, 0.15), V(0, 0.28, -0.09), V(0, 0.49, -0.39), V(0, 0.86, -0.53)]),
    (t) => 0.189 * (1 - t * t),
    10,
    7,
    0.66,
  )
  const spines = new T.InstancedMesh(fin, gild, 64)
  spines.frustumCulled = false
  root.add(spines)
  const pearls = new T.InstancedMesh(sphere, gild, 128)
  pearls.frustumCulled = false
  root.add(pearls)
  const tail = group(root)
  for (let i = -5; i <= 5; i++) {
    let x = 0.22 * i
    stroke(
      tail,
      i % 2 ? gild : aquamarine,
      [
        [0, 0, 0],
        [x * 0.48, 0.44 * cos(i * 3), -0.84],
        [x, 0.76 + 0.43 * sin(i * 2), -1.62],
        [x * 0.82, 0.36 + 0.366 * sin(i), -2.52],
        [x * 1.34, 1.4 + 0.7 * cos(i * 4), -3.7 + 0.21 * abs(i)],
      ],
      0.165,
    )
  }
  const sparks = new T.BufferGeometry(),
    v = new Float32Array(182 * 3),
    ps = new T.BufferAttribute(v, 3)
  sparks.setAttribute('position', ps)
  let dots = new T.Points(
    sparks,
    new T.PointsMaterial({
      color: 0xffbd46,
      size: 0.047,
      transparent: true,
      opacity: 0.67,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  dots.frustumCulled = false
  head.add(dots)
  root.traverse((child) => {
    child.castShadow = false
  })
  const trails = Array.from({ length: 34 }, () => glow(root, 0, 0, 0, 3.6, 0x9de8d7, 0.13))
  const start: Pt[] = [
    [1, 20, -18],
    [4, 23, -20],
    [10, 21, -24],
    [10, 17, -28],
    [4, 17, -30],
    [-4, 20, -32],
    [-5, 24, -34],
    [0, 25, -36],
    [7, 22, -38],
    [6, 18, -39],
    [0, 15, -41],
    [-5, 14, -44],
  ]
  const home: Pt[] = [
    [3.16, 6.56, 3.18],
    [5.13, 6.92, 1.94],
    [8.81, 7.82, 0.64],
    [10.84, 10.69, -1.53],
    [7.21, 12.51, -4.22],
    [1.12, 11.13, -6.3],
    [-4.23, 11.67, -8.31],
    [-4.04, 14.94, -11.42],
    [0.16, 16.35, -14.31],
    [5.64, 15.53, -17.12],
    [7.66, 12.09, -18.46],
    [4.52, 9.8, -19.2],
  ]
  const dive: Pt[] = [
    [3.77, 5.98, 7.8],
    [6.43, 6.18, 6.23],
    [10.48, 7.59, 3.34],
    [10.62, 11.25, -0.71],
    [5.48, 13.77, -3.41],
    [-0.14, 12.37, -5.91],
    [-4.22, 12.84, -10.04],
    [-2.04, 15.66, -12.2],
    [4.21, 15.72, -16.24],
    [8.62, 13.47, -19.42],
    [7.51, 10.86, -20.44],
    [4.14, 9.5, -21.83],
  ]
  const banks = Array.from({ length: 11 }, () => {
    const veil = new T.ShaderMaterial({
      uniforms: { t: time, mood, alpha: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 u;uniform float alpha,t,mood;${glslNoise}
 void main(){vec2 q=u*3.;float f=fbm(q+vec2(t*.11,0.)+fbm(q*1.6-t*.21));
 float a=1.-smoothstep(.15,.53,length(u-.5)+(f-.51)*.27);
 vec3 col=mood<.5?vec3(.859,.846,.744):mood<1.5?vec3(1.,.47,.19):vec3(.112,.236,.462);
 gl_FragColor=vec4(col,a*alpha*smoothstep(.21,.67,f));}`,
    })
    let cloud = make(root, new T.PlaneGeometry(18, 8.9), veil, false)
    return { cloud, veil }
  })
  const mat = new T.Matrix4(),
    up = V(0, 1, 0),
    r = rng(489),
    seeds = Array.from({ length: 182 }, () => r())
  let frames: Frame[] = [],
    curve = new T.CatmullRomCurve3()
  return (t: number, progress: number, active: boolean) => {
    let p = active ? progress : 1
    banks.forEach(({ cloud, veil }, i) => {
      let f = smooth(0.0, 0.34, p)
      veil.uniforms.alpha.value = 0.76 - 0.55 * f
      cloud.position.set(
        sin(i * 5.82 + 0.088 * t) * 9.18,
        mix(20.62, 11.8, f) + 2.9 * sin(i * 2.3 + t * 0.139),
        -12 - i * 1.21,
      )
      cloud.rotation.z = 0.19 * cos(i + t * 0.081)
    })
    const salute = smooth(0.69, 0.818, p) * smooth(1, 0.818, p)
    gild.emissiveIntensity = 0.32 + 0.7 * surge.value + 0.1 * mood.value
    amber.emissiveIntensity = 3 + surge.value * 2
    curve.points = home.map((a, i) => {
      let k = i / 11,
        l = smooth(0.011, 0.49 + 0.23 * k, p),
        f = smooth(0.48 + 0.1 * k, 0.835 + 0.165 * k, p)
      let v = V(...start[i])
        .lerp(V(...dive[i]), l)
        .lerp(V(...a), f)
      v.x += sin(p * PI * 4) * 3.68 * (1 - l) + sin(t * 0.85 + k * 12) * (0.09 + 0.52 * k)
      v.y += sin(t * 1.22 - k * 14) * (0.157 + 0.33 * k) + salute * max(0, 1 - 0.4 * i) * 1.03
      v.z += cos(t * 0.78 - k * 18) * (0.111 + 0.84 * k)
      return v
    })
    curve.updateArcLengths()
    frames.length = 0
    for (let i = 0; i <= 256; i++) {
      let u = i / 256,
        p = curve.getPointAt(u),
        d = curve.getTangentAt(u).negate()
      let x = V().crossVectors(up, d).normalize(),
        y = V().crossVectors(d, x).normalize()
      let q = new T.Quaternion().setFromRotationMatrix(mat.makeBasis(x, y, d))
      let r = (0.799 + 0.057 * sin(21 * u + t * 0.4)) * (1 - 0.84 * u ** 2.1)
      frames.push({ p, q, r, x, y })
      if (i % 4 === 0 && i < 256) {
        let j = i / 4,
          b = p.clone().addScaledVector(y, r * 0.94),
          scale = r * (1.07 + 0.26 * sin(3.7 * j))
        spines.setMatrixAt(j, mat.compose(b, q, V(scale, scale, scale)))
        for (let s of [-1, 1]) {
          let a = p
            .clone()
            .addScaledVector(x, s * r * 0.925)
            .addScaledVector(y, r * 0.346)
          pearls.setMatrixAt(2 * j + (s + 1) / 2, mat.compose(a, q, V(0.058 * r, 0.091 * r, 0.215 * r)))
        }
      }
    }
    spines.instanceMatrix.needsUpdate = pearls.instanceMatrix.needsUpdate = true
    body(frames)
    wind(frames, t)
    head.position.copy(frames[0].p)
    head.rotation.set(
      0.173 - 0.38 * salute + 0.057 * sin(t * 1.63) + 0.36 * (1 - smooth(0.14, 0.48, p)),
      -0.897 + 0.053 * cos(t * 0.9),
      -0.054 + 0.053 * sin(t * 0.91),
      'YXZ',
    )
    head.scale.setScalar(1.087)
    face(t)
    tail.position.copy(frames[256].p)
    tail.quaternion.copy(frames[256].q)
    tail.rotateZ(0.43 * sin(t))
    tail.scale.setScalar(1.28)
    legs.forEach((leg, i) => leg(frames[[5, 7, 32, 34][i] * 4], t + i))
    for (let i = 0; i < 182; i++) {
      let f = (seeds[i] + t * 0.452) % 1,
        j = i % 2 ? 1 : -1
      ps.setXYZ(
        i,
        j * (0.365 + f * 0.4) + sin(i * 18 + t * 0.6) * f * 0.48,
        0.092 - 0.82 * f + f * 0.418 * cos(i * 7 + t),
        2.19 + f * 2.339,
      )
    }
    ps.needsUpdate = true
    trails.forEach((sprite, i) => {
      let f = frames[Math.floor((i + 0.5) * 7.5)]
      sprite.position
        .copy(f.p)
        .addScaledVector(f.x, cos(i * 22 + t * 0.7) * 1.21)
        .addScaledVector(f.y, sin(i * 1.66 + t * 0.613) * 1.07)
      sprite.material.opacity = 0.075 + 0.073 * surge.value + 0.09 * (i / 34)
      sprite.scale.setScalar(3.65 + 1.37 * sin(i + t) + 2 * surge.value)
    })
  }
}
