import * as T from 'three'
import {
  M,
  V,
  TAU,
  group,
  mesh,
  box,
  cyl,
  ball,
  rod,
  beam,
  ring,
  customGeo,
  rand,
  paint,
  bake,
  mobile,
  label,
  lamp,
  line,
  glow,
  canvasTex,
} from './craft'
import { HALF, DEPTH } from './vault'
export function water(p: T.Group, w: number, d: number, x: number, y: number, z: number, vault = false) {
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDay: { value: 0 },
      uVault: { value: vault ? 1 : 0 },
      boats: { value: new T.Vector2(-7, 8) },
      reflection: { value: null },
      mirrorProjection: { value: new T.Matrix4() },
    },
    vertexShader: `varying vec2 v;varying vec4 imagePos;uniform mat4 mirrorProjection; void main(){v=position.xz;imagePos=mirrorProjection*modelMatrix*vec4(position,1.0);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec2 v;uniform float uTime,uDay,uVault;uniform vec2 boats;uniform sampler2D reflection;varying vec4 imagePos;
 float wake(vec2 p,float b,float s){vec2 q=vec2((p.x-b)*s,p.y);float behind=smoothstep(-0.2,1.5,-q.x)*exp(-abs(q.x)*.19);return behind*exp(-abs(abs(q.y)-(-q.x*.18)) * 4.0)*(.5+.5*cos(17.*q.y-3.*q.x+uTime*2.));}
 void main(){float x=v.x,z=v.y,t=uTime*.62;float wobble=sin(13.*z+x*.71+t)*.30+sin(z*7.-t+x*.68)*.25+sin(z*31.+x*1.2+t)*.13;
 float wave=sin(z*22.+sin(x*.9+z*6.+t)*2.1+t*1.7)+.65*sin(z*40.+x*1.7-t*2.)+.4*sin(z*65.+x*2.6+t);
 float streak=smoothstep(.41,1.71,wave),fine=smoothstep(1.26,1.89,wave);float g=exp(-abs(x+1.4+wobble*5.6)*.31)+.51*exp(-abs(x-10.+wobble*2.)*.82)+.52*exp(-abs(x+11.+wobble*4.)*.71);
 vec2 uv=.5+.5*imagePos.xy/max(imagePos.w,1e-5);uv.x+=.0026*wobble+.0016*sin(z*32.+x*.96+t);uv.y+=.0041*sin(z*13.+x*.53+t)+wave*.0018;
 vec3 reflected=texture2D(reflection,clamp(uv,.002,.998)).rgb;
 vec3 base=mix(vec3(.006,.037,.046),vec3(.018,.088,.090),.46+.21*sin(x*.53+z*.86+t*.24)+streak*.17);
 float band=g*(.30+.70*streak)*(.48+.34*cos(z*4.+wobble));base+=vec3(.17,.065,.018)*band;
 base+=reflected*vec3(.56,.48,.42)*(.78+.15*wobble);
 float boatTrail=wake(vec2(x,z-.63),boats.x,1.)+wake(vec2(x,z+1.1),boats.y,-1.);
 base+=vec3(.17,.29,.25)*boatTrail+vec3(.010,.026,.029)*fine;
 base=mix(base,base*.84+vec3(.027,.081,.092),uDay*.7);
 if(uVault>.5){float caustic=abs(sin(x*1.7+z*3.+t*.84)+sin(x*2.6-z*1.83-t*.76)*.66);base=vec3(.009,.043,.049)+vec3(.12,.19,.15)*exp(-caustic*12.)*(.3+streak*.6)+vec3(.13,.065,.026)*band;}
 gl_FragColor=vec4(base,1.0);
 #include <colorspace_fragment>
 }`,
  })
  const g = new T.PlaneGeometry(w, d)
  g.rotateX(-Math.PI / 2)
  const m = mesh(p, g, material, x, y, z)
  m.userData.keep = true
  return material
}
const ashlar = [M.stone, M.lightStone, M.shadeStone, paint('#a99c88'), paint('#b2ab99')]
function paving(p: T.Group, x: number, z: number, w: number, d: number, level: number) {
  box(p, x, level - 0.29, z, w, 0.49, d, M.shadeStone)
  const stepX = w / Math.ceil(w / 1.65),
    stepZ = d / Math.ceil(d / 0.76)
  for (let j = 0; j < Math.round(d / stepZ); j++) {
    let bx = -w / 2
    for (let k = 0; bx < w / 2 - 0.01; k++) {
      const ww = Math.min(w / 2 - bx, k === 0 && j % 2 ? stepX * 0.5 : stepX)
      box(
        p,
        x + bx + ww / 2,
        level - 0.013,
        z - d / 2 + (j + 0.5) * stepZ,
        ww - 0.017,
        0.065,
        stepZ - 0.014,
        ashlar[Math.floor(rand() * 5)],
      )
      bx += ww
    }
  }
}
function curvedRoof(p: T.Group, w: number, d: number, y: number, rise: number, ornate: boolean) {
  const geo: number[] = [],
    idx: number[] = []
  const peak = (u: number, v: number, s: number) =>
    V(
      (u - 0.5) * w,
      y + rise * (1 - v) ** 1.68 + 0.4 * Math.abs(u * 2 - 1) ** 4 * (0.6 + 0.4 * v),
      (s * v * d) / 2,
    )
  for (const s of [-1, 1]) {
    const off = geo.length / 3,
      N = 24,
      J = 7
    for (let j = 0; j <= J; j++)
      for (let i = 0; i <= N; i++) {
        geo.push(...peak(i / N, j / J, s).toArray())
        if (j && i) {
          const a = off + j * (N + 1) + i
          idx.push(a, a - 1, a - N - 1, a - 1, a - N - 2, a - N - 1)
        }
      }
    for (let i = 0; i <= Math.round(w * 3.7); i++) {
      const pts = Array.from({ length: 7 }, (_, j) =>
        peak(i / Math.round(w * 3.7), j / 6, s).add(V(0, 0.025, 0)),
      )
      line(p, pts, ornate ? 0.047 : 0.035, M.ridge, 5)
    }
    for (const [v, dy, r, mat] of [
      [1, -0.02, 0.057, M.gold],
      [0.96, -0.117, 0.108, M.red],
    ] as const)
      line(
        p,
        Array.from({ length: 13 }, (_, i) => peak(i / 12, v, s).add(V(0, dy, 0))),
        r,
        mat,
      )
  }
  const m = mesh(p, customGeo(geo, idx), M.tile)
  m.material.side = T.DoubleSide
  line(
    p,
    Array.from({ length: 13 }, (_, i) => peak(i / 12, 0, 1).add(V(0, 0.06, 0))),
    ornate ? 0.115 : 0.07,
    M.oldgold,
  )
  for (const s of [-1, 1]) {
    const v = peak((s + 1) / 2, 0, 1)
    line(
      p,
      [
        v.clone().add(V(-s * 0.36, 0.03, 0)),
        v.clone().add(V(0, 0.12, 0)),
        v.clone().add(V(s * 0.14, 0.35, 0)),
      ],
      ornate ? 0.119 : 0.06,
      M.gold,
    )
  }
}
function shop(
  p: T.Group,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  title: string,
  cloth: string,
) {
  const g = group(p, x, 0.09, z)
  box(g, 0, 0.15, 0, w + 0.17, 0.25, d + 0.12, M.wood)
  box(g, 0, h * 0.51, -d * 0.35, w * 0.96, h, d * 0.25, M.ox)
  const bays = 3
  for (let j = 0; j < bays; j++) {
    const q = ((j - 1) * w) / 3
    box(g, q, h * 0.48, -d * 0.12, w * 0.3, h * 0.75, 0.1, M.silk)
    for (let a = -2; a <= 2; a++)
      box(g, q + a * w * 0.055, h * 0.51, -d * 0.05, 0.051, h * 0.68, 0.09, M.wood)
    for (let a = 0; a < 4; a++) box(g, q, 0.43 + a * h * 0.17, -d * 0.04, w * 0.3, 0.05, 0.1, M.wood)
    box(g, q, 0.47, d * 0.29, w * 0.29, 0.7, 0.49, M.wood)
    box(g, q, 0.86, d * 0.29, w * 0.3, 0.09, 0.68, M.gold)
    for (let k = 0; k < 4; k++) {
      const mx = q + (k - 1.5) * w * 0.057
      ball(g, mx, 1.0, d * 0.3, 0.099, 0.16, 0.09, k % 2 ? M.jade : M.ivory)
    }
  }
  for (const side of [-1, 1]) box(g, side * w * 0.473, h * 0.54, 0, 0.14, h * 0.88, d * 0.93, M.red)
  for (let i = 0; i <= bays; i++) {
    const pos = (i / bays - 0.5) * w
    cyl(g, pos, h * 0.52, d * 0.46, 0.114, 0.147, h, M.red)
    for (const dy of [0.12, h - 0.12]) cyl(g, pos, dy, d * 0.46, 0.16, 0.16, 0.12, M.gold)
  }
  box(g, 0, h - 0.1, d * 0.48, w + 0.22, 0.24, 0.29, M.teal)
  label(g, title, 0, h - 0.14, d * 0.48 + 0.17, w * 0.51, 0.45, '#392d28', '#edcd87')
  curvedRoof(g, w + 0.9, d + 1.06, h + 0.24, 1.02, true)
  for (const dx of [-0.43, 0.43]) lamp(g, w * dx, h - 0.55, d * 0.62, 0.36, dx > 0)
  const sign = group(g, -w * 0.52, 0, d * 0.6)
  rod(sign, V(0, 0, 0), V(0, h + 0.16, 0), 0.06, M.wood)
  beam(sign, V(-0.42, h, 0), V(0.42, h, 0), 0.065, M.gold)
  label(sign, title, 0, h * 0.52, 0.07, 0.66, h * 0.83, cloth, '#3e302c', true)
  const banner = mobile(group(g, w * 0.51, h + 0.68, d * 0.47))
  rod(g, V(w * 0.51, 0, d * 0.47), V(w * 0.51, h + 0.83, d * 0.47), 0.037, M.bronze)
  const fabric = canvasTex(256, 160, (c) => {
    c.fillStyle = cloth
    c.fillRect(0, 0, 256, 160)
    c.strokeStyle = '#7c4635'
    c.lineWidth = 5
    c.strokeRect(8, 7, 240, 146)
    c.fillStyle = '#693d30'
    c.font = '96px "Songti SC",serif'
    c.textAlign = 'center'
    c.fillText(title.includes('茶') ? '茶' : '酒', 123, 117)
  })
  const clothMat = new T.MeshStandardMaterial({ map: fabric, side: T.DoubleSide, roughness: 0.96 })
  const flag = mesh(banner, new T.PlaneGeometry(0.91, 0.59, 12, 5), clothMat, 0.45, -0.31, 0)
  flag.userData.keep = true
  flag.name = 'wine-pennant'
  return banner
}
const peopleColors = ['#ac4f44', '#bda393', '#698a85', '#ad777e', '#65596d', '#c78a58'].map((c) =>
  paint(c),
)
const skin = paint('#c79d7c'),
  hair = paint('#302b2e')
function person(p: T.Group, x: number, y: number, z: number, size: number, carry: boolean) {
  const g = group(p, x, y, z)
  g.rotation.y = rand() * TAU
  g.scale.setScalar(size)
  const cloth = peopleColors[Math.floor(rand() * peopleColors.length)]
  cyl(g, 0, 0.37, 0, 0.104, 0.25, 0.68, cloth, 10)
  ball(g, 0, 0.79, 0, 0.145, 0.25, 0.11, cloth)
  cyl(g, 0, 0.63, 0, 0.138, 0.147, 0.056, M.gold, 9)
  ball(g, 0, 1.105, 0, 0.12, 0.149, 0.11, skin)
  ball(g, 0, 1.18, -0.009, 0.125, 0.092, 0.119, hair)
  ball(g, 0, 1.27, -0.051, 0.081, 0.073, 0.087, hair)
  for (const s of [-1, 1]) {
    rod(g, V(s * 0.11, 0.93, 0), V(s * 0.2, 0.67, 0.045), 0.09, cloth, 0.123)
    ball(g, s * 0.2, 0.65, 0.071, 0.062, 0.065, 0.057, skin)
  }
  if (carry) {
    rod(g, V(0.18, 0.69, 0.08), V(0.36, 0.86, 0.11), 0.019, M.bronze)
    if (rand() > 0.46) lamp(g, 0.36, 0.64, 0.11, 0.13, true)
    else ball(g, 0.35, 0.91, 0.11, 0.13, 0.14, 0.032, M.ivory, 10)
  }
}
function bridge(p: T.Group) {
  const g = group(p, 3.64, -0.34, 3.64)
  const span = 4.05,
    thick = 1.69,
    arch = (z: number) => 2.92 * Math.sqrt(Math.max(0, 1 - (z / span) ** 2))
  const top = (z: number) =>
    0.4 + 2.95 * Math.cos((Math.min(1, Math.abs(z) / 4.92) * Math.PI) / 2) ** 0.83
  const s = new T.Shape()
  s.moveTo(-4.92, 0.18)
  for (let j = 0; j <= 48; j++) {
    const z = -4.92 + (9.84 * j) / 48
    s.lineTo(z, top(z))
  }
  s.lineTo(4.92, -0.11)
  s.lineTo(span, -0.11)
  for (let j = 0; j <= 50; j++) {
    const a = (j * Math.PI) / 50
    s.lineTo(span * Math.cos(a), arch(span * Math.cos(a)))
  }
  s.lineTo(-4.92, -0.11)
  s.closePath()
  const geo = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false })
  geo.rotateY(-Math.PI / 2)
  mesh(g, geo, M.stone, thick / 2, 0, 0)
  for (const side of [-1, 1]) {
    const face = side * (thick / 2 + 0.021)
    for (let k = 0; k < 31; k++) {
      const a = (k * Math.PI) / 31 + 0.004,
        b = ((k + 1) * Math.PI) / 31 - 0.004,
        coords: number[] = []
      for (const [v, r] of [
        [a, 0],
        [b, 0],
        [b, 0.28],
        [a, 0.28],
      ])
        coords.push(face, (2.92 + r) * Math.sin(v), (span + r) * Math.cos(v))
      const q = mesh(g, customGeo(coords, [0, 1, 2, 0, 2, 3]), ashlar[(k * 7) % 5])
      q.material.side = T.DoubleSide
    }
    for (let k = 0; k < 13; k++) {
      const z = -4.83 + (k * 9.66) / 12,
        y = top(z)
      box(g, face, y + 0.38, z, 0.18, 0.78, 0.2, M.lightStone)
      box(g, face, y + 0.79, z, 0.25, 0.085, 0.26, M.shadeStone)
      ball(g, face, y + 0.9, z, 0.117, 0.14, 0.117, M.lightStone)
      if (k < 12) {
        const nz = z + 9.66 / 12
        for (const h of [0.3, 0.66])
          beam(g, V(face, y + h, z), V(face, top(nz) + h, nz), 0.105, M.lightStone)
      }
      if (k % 4 === 0) {
        cyl(g, face, y + 1.13, z, 0.043, 0.051, 0.45, M.oldgold)
        lamp(g, face, y + 1.49, z, 0.23, k % 8 === 0)
      }
    }
  }
  for (let k = 0; k < 23; k++) {
    const z = -4.81 + (9.62 * k) / 22
    box(g, 0, top(z) + 0.025, z, thick * 1.02, 0.064, 0.14, M.lightStone)
  }
  for (let i = 0; i < 6; i++) {
    const z = -3.74 + i * 1.36
    person(g, ((i % 2) - 0.5) * 0.58, top(z) + 0.052, z, 0.81 + rand() * 0.13, true)
  }
}
const curtainTex = canvasTex(128, 160, (c) => {
  const gradient = c.createLinearGradient(0, 0, 128, 0)
  for (let j = 0; j <= 8; j++) gradient.addColorStop(j / 8, j % 2 ? '#ffd287' : '#d88f46')
  c.fillStyle = gradient
  c.fillRect(0, 0, 128, 160)
  c.fillStyle = '#aa603d'
  for (const y of [8, 13, 139, 145]) c.fillRect(0, y, 128, 2)
  for (let x = 3; x < 128; x += 14) {
    c.beginPath()
    c.moveTo(x, 133)
    c.quadraticCurveTo(x + 6, 120, x + 13, 133)
    c.strokeStyle = '#b67441'
    c.lineWidth = 2
    c.stroke()
  }
})
const curtain = new T.MeshBasicMaterial({ map: curtainTex, color: '#f6d4a1' })
const paintwork = canvasTex(512, 64, (c) => {
  c.fillStyle = '#255354'
  c.fillRect(0, 0, 512, 64)
  c.strokeStyle = '#dab16f'
  c.lineWidth = 3
  c.strokeRect(3, 5, 506, 54)
  for (let i = 0; i < 12; i++) {
    const x = i * 43
    c.beginPath()
    c.moveTo(x, 43)
    c.bezierCurveTo(x + 7, 42, x + 9, 14, x + 29, 16)
    c.bezierCurveTo(x + 48, 15, x + 44, 42, x + 26, 36)
    c.quadraticCurveTo(x + 17, 28, x + 30, 24)
    c.stroke()
  }
})
const paintedHull = new T.MeshStandardMaterial({ map: paintwork, roughness: 0.53, side: T.DoubleSide })
function boat(p: T.Group, color: T.Material) {
  const g = mobile(group(p))
  const path = [
    [-3.06, 0.77],
    [-2.7, 0.22],
    [-2.0, 0],
    [1.89, 0],
    [2.66, 0.2],
    [3.12, 0.76],
  ]
  const shape = new T.Shape()
  path.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.bezierCurveTo(1.65, 0.4, -1.62, 0.4, -3.06, 0.77)
  shape.closePath()
  const hull = new T.ExtrudeGeometry(shape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelSize: 0.094,
    bevelThickness: 0.1,
    bevelSegments: 2,
  })
  mesh(g, hull, M.wood, 0, 0, -0.56)
  for (const s of [-1, 1]) {
    line(
      g,
      path.map(([x, y]) => V(x, y + 0.052, s * 0.67)),
      0.061,
      M.gold,
    )
    line(
      g,
      [V(-3.0, 0.78, s * 0.63), V(-1.7, 0.47, s * 0.63), V(1.7, 0.47, s * 0.63), V(3.13, 0.8, s * 0.63)],
      0.075,
      color,
    )
  }
  for (const s of [-1, 1]) {
    const stripe = mesh(g, new T.PlaneGeometry(3.92, 0.25), paintedHull, 0, 0.25, 0.661 * s)
    stripe.rotation.y = s > 0 ? 0 : Math.PI
    for (const x of [-2.75, 2.78]) {
      ball(g, x, 0.61, s * 0.61, 0.122, 0.103, 0.065, M.gold, 9)
      rod(g, V(x, 0.64, s * 0.61), V(x + Math.sign(x) * 0.15, 0.91, s * 0.6), 0.036, M.gold)
    }
  }
  box(g, 0, 0.43, 0, 4.62, 0.13, 1.2, M.rose)
  box(g, 0, 0.91, -0.18, 2.91, 0.87, 0.48, curtain)
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const x = (i - 1.5) * 1.06
      cyl(g, x, 1.01, s * 0.52, 0.05, 0.068, 1.14, M.red, 8)
      box(g, x, 1.51, s * 0.52, 0.19, 0.1, 0.17, M.gold)
      if (i < 3) {
        for (let j = 1; j < 4; j++) box(g, x + j * 0.25, 1.01, s * 0.32, 0.03, 0.78, 0.03, M.bronze)
        box(g, x + 0.5, 1.26, s * 0.34, 1, 0.038, 0.039, M.bronze)
      }
    }
  curvedRoof(g, 3.97, 1.69, 1.64, 0.5, false)
  for (const x of [-1.72, 1.72]) for (const z of [-0.69, 0.69]) lamp(g, x, 1.26, z, 0.192, true)
  person(g, 2.18, 0.5, 0, 0.69, false)
  rod(g, V(1.94, 1.1, 0), V(3.02, -0.18, 1.1), 0.027, M.bronze)
  bake(g)
  return g
}
function foliageTexture(plum: boolean) {
  return canvasTex(128, 128, (c) => {
    for (let k = 0; k < (plum ? 32 : 50); k++) {
      const a = rand() * TAU,
        rr = Math.sqrt(rand()) * 0.49,
        x = 64 + Math.cos(a) * rr * 116,
        y = 64 + Math.sin(a) * rr * 128
      c.save()
      c.translate(x, y)
      c.rotate(rand() * 2 - 0.5)
      if (plum) {
        const size = 2.4 + rand() * 4
        for (let j = 0; j < 5; j++) {
          const an = (j * TAU) / 5
          c.fillStyle = ['#dc8e90', '#eba9a3', '#cf757f', '#eeb9b0'][Math.floor(rand() * 4)]
          c.beginPath()
          c.ellipse(
            Math.cos(an) * size * 0.49,
            Math.sin(an) * size * 0.49,
            size * 0.64,
            size * 0.47,
            an,
            0,
            TAU,
          )
          c.fill()
        }
        c.fillStyle = '#ffc58b'
        c.fillRect(-1, -1, 2.5, 2.5)
      } else {
        c.fillStyle = ['#788968', '#94a479', '#647d67', '#a4ae79'][Math.floor(rand() * 4)]
        c.beginPath()
        c.ellipse(0, 0, 1.8 + rand() * 1.5, 7 + rand() * 5, 0, 0, TAU)
        c.fill()
      }
      c.restore()
    }
  })
}
const leaves = [false, true].map(
  (v) =>
    new T.MeshBasicMaterial({
      map: foliageTexture(v),
      side: T.DoubleSide,
      alphaTest: 0.38,
      color: v ? '#e3a4b0' : '#87a78e',
    }),
)
function tree(p: T.Group, x: number, z: number, size: number, plum: boolean) {
  const g = group(p, x, 0.12, z)
  g.scale.setScalar(size)
  paving(g, 0, 0, 1.33, 1.33, 0.13)
  const bark = plum ? M.rose : M.wood
  rod(g, V(0, 0, 0), V(0.09, 1.5, -0.12), 0.21, bark, 0.14)
  rod(g, V(0.09, 1.45, -0.12), V(-0.2, 2.58, 0), 0.14, bark, 0.07)
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4 + rand(),
      r = 0.97 + rand() * 0.9,
      start = V(0.08, 1.2 + rand(), -0.1),
      joint = V(Math.cos(a) * r * 0.5, 2.37 + rand() * 0.58, Math.sin(a) * r * 0.48),
      end = V(Math.cos(a) * r, 2.71 + rand() * 1.1, Math.sin(a) * r)
    rod(g, start, joint, 0.095, bark, 0.055)
    rod(g, joint, end, 0.056, bark, 0.026)
    for (let j = 0; j < 5; j++) {
      const v = end.clone().add(V((rand() - 0.5) * 0.97, rand() * 0.78, (rand() - 0.5) * 0.94))
      rod(g, end, v, 0.029, bark, 0.009, 5)
      if (plum) {
        const q = mesh(g, new T.PlaneGeometry(1.08, 0.85), leaves[1], v.x, v.y, v.z)
        q.rotation.y = rand() * TAU
        q.rotation.x = (rand() - 0.5) * 1.0
      } else {
        const l = 1.06 + rand() * 1.35,
          tip = v.clone().add(V(Math.cos(a) * 0.22, -l, Math.sin(a) * 0.22))
        line(g, [v, v.clone().add(V(0.13, -l * 0.35, 0.1)), tip], 0.014, M.jade, 4)
        for (let k = 0; k < 2; k++) {
          const f = (k + 0.5) / 2,
            c = v.clone().lerp(tip, f)
          const q = mesh(g, new T.PlaneGeometry(0.48, l * 0.64), leaves[0], c.x, c.y, c.z)
          q.rotation.y = 0.2 + rand() * 2.3
        }
      }
    }
  }
}
export function makeMarket(p: T.Group) {
  const waterY = -0.33
  box(p, 0, -0.48, 0, HALF * 2 - 0.12, 0.24, DEPTH * 2 - 0.12, M.teal)
  paving(p, 0, -3.72, HALF * 2, 9.58, 0.04)
  paving(p, 0, 7.87, HALF * 2, 1.38, 0.05)
  for (const z of [1.1, 7.16]) {
    box(p, 0, -0.16, z, HALF * 2, 0.4, 0.28, M.stone)
    box(p, 0, 0.055, z, HALF * 2, 0.105, 0.39, M.lightStone)
  }
  const canal = water(p, 34.75, 6.02, 0, waterY, 4.15)
  for (const x of [-16.95, -12.5, -8.1, -3.75, 0.28, 7.68, 11.8, 16.95])
    for (const z of [1.0, 7.44]) {
      cyl(p, x, 0.41, z, 0.097, 0.115, 0.71, M.lightStone, 8)
      ball(p, x, 0.83, z, 0.13, 0.17, 0.13, M.lightStone)
    }
  const flags = [
    shop(p, -10.12, -3.15, 5.46, 3.6, 2.57, '长安酒肆', '#c9a36a'),
    shop(p, 8.8, -4.85, 4.92, 3.21, 2.61, '上元灯市', '#cb9b71'),
    shop(p, 14.05, -2.53, 3.74, 3.17, 2.23, '平康茶坊', '#d5ac78'),
    shop(p, -15.09, -5.04, 3.18, 2.86, 2.22, '胡姬酒家', '#be8466'),
  ]
  for (const [a, b, z] of [
    [-16, -6, 0.2],
    [6.5, 16, 0.44],
    [-13, -6, -0.61],
  ]) {
    const point = (t: number) => V(a + (b - a) * t, 3.42 - 0.62 * Math.sin(t * Math.PI), z)
    for (const x of [a, b]) {
      cyl(p, x, 1.71, z, 0.052, 0.095, 3.42, M.wood)
      ball(p, x, 3.52, z, 0.12, 0.15, 0.12, M.gold)
    }
    line(
      p,
      Array.from({ length: 9 }, (_, k) => point(k / 8)),
      0.025,
      M.rose,
    )
    for (let k = 0; k < 9; k++) {
      const v = point((k + 0.4) / 9)
      lamp(p, v.x, v.y - 0.27, v.z, 0.215, k % 3 !== 0)
    }
  }
  bridge(p)
  const boats = [boat(p, M.red), boat(p, M.teal)]
  const lotus = mobile(group(p))
  const petal = [glow('#ee9a7e'), glow('#edb680'), glow('#ca726b')]
  for (let i = 0; i < 44; i++) {
    const x = (rand() - 0.5) * 33.5,
      z = 1.45 + rand() * 5.4
    if (Math.abs(z - 4.8) < 0.86 && Math.abs(x + 6) < 3.5) continue
    const size = 0.12 + rand() * 0.12
    const g = group(lotus, x, waterY + 0.044, z)
    g.rotation.y = rand() * TAU
    cyl(g, 0, 0, 0, size, size * 0.92, 0.042, M.jade, 8)
    for (let j = 0; j < 7; j++) {
      const a = (j * TAU) / 7
      const q = ball(
        g,
        Math.cos(a) * size * 0.57,
        0.077,
        Math.sin(a) * size * 0.57,
        size * 0.37,
        size * 0.47,
        size * 0.68,
        petal[i % 3],
        7,
      )
      q.rotation.y = Math.PI / 2 - a
      q.rotation.x = -0.62
    }
    ball(g, 0, 0.14, 0, size * 0.27, size * 0.51, size * 0.27, M.ember, 8)
  }
  bake(lotus)
  tree(p, -14.47, -0.62, 1.13, true)
  tree(p, -6.97, -6.23, 1.24, false)
  tree(p, 6.04, -1.4, 1.03, true)
  tree(p, 15.71, 0.3, 0.99, false)
  tree(p, -16.29, 7.83, 0.65, false)
  tree(p, 11.2, -7.44, 1.25, true)
  for (let j = 0; j < 32; j++) {
    const x = -16 + rand() * 32,
      z = j % 4 === 0 ? 7.65 + rand() * 0.59 : -0.52 + rand() * 1.27
    if (Math.abs(x - 3.64) < 1.24) continue
    person(p, x, 0.08, z, 0.66 + rand() * 0.31, rand() > 0.23)
  }
  for (const x of [-13.8, -7, 9.8, 14.3]) {
    const z = 7.79
    box(p, x, 0.22, z, 0.45, 0.42, 0.43, M.shadeStone)
    cyl(p, x, 0.98, z, 0.066, 0.098, 1.17, M.wood)
    lamp(p, x, 1.7, z, 0.29)
    cyl(p, x, 1.99, z, 0.19, 0.32, 0.09, M.bronze, 6)
  }
  bake(p)
  return { canal, boats, flags, lotus }
}
