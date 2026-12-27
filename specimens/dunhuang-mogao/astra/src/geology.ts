import * as T from 'three'
import {
  Craft,
  grid,
  mat,
  palette as P,
  painted,
  canvas,
  tex,
  rng,
  pebble,
  TAU,
  panel,
  walkway,
  stoneStep,
  type V,
} from './craft'
import { mural, ceiling, beamPaint } from './paint'
export const snowCover = { value: 0 }
export const waterClock = { value: 0 }
export const waterNight = { value: 0 }
export const waterMirror = { value: new T.Matrix4() },
  reflectedScene = { value: null as T.Texture | null }
const smooth = (a: number) => a * a * (3 - 2 * a)
function hash(x: number, y: number) {
  const k = Math.sin(x * 128.35 + y * 61.3) * 43758.53
  return k - Math.floor(k)
}
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(x - i),
    v = smooth(y - j)
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) +
    (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  )
}
function natural(m: T.MeshStandardMaterial, sand = false) {
  m.side = T.DoubleSide
  m.onBeforeCompile = (s) => {
    s.uniforms.snowCover = snowCover
    s.vertexShader = 'varying vec3 vEarth; varying float vSlope;\n' + s.vertexShader
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvEarth=position;vSlope=normal.y;',
    )
    s.fragmentShader =
      'uniform float snowCover;varying vec3 vEarth;varying float vSlope;\n' +
      `
 float hRock(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float stoneNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hRock(i),hRock(i+vec3(1,0,0)),f.x),mix(hRock(i+vec3(0,1,0)),hRock(i+vec3(1,1,0)),f.x),f.y),mix(mix(hRock(i+vec3(0,0,1)),hRock(i+vec3(1,0,1)),f.x),mix(hRock(i+vec3(0,1,1)),hRock(i+vec3(1)),f.x),f.y),f.z);}
 ` +
      s.fragmentShader
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 vec3 p=vEarth;float slow=stoneNoise(p*.24),grit=stoneNoise(p*4.3),fines=stoneNoise(p*14.);
 float seam=p.y+.75*sin(p.x*.13+p.z*.2)+.5*sin(p.x*.32)+slow*.68;
 ` +
        (sand
          ? `float ripple=sin(p.z*4.8+p.x*1.4+slow*4.1);
 diffuseColor.rgb*=.86+.12*slow+.08*grit+.045*ripple;
 `
          : `float bed=stoneNoise(vec3(seam*.87,1.3,1.7)),lump=stoneNoise(p*1.35);
 float layer=smoothstep(.72,.95,sin(seam*2.2+sin(seam*.8)*1.5))*.15;
 diffuseColor.rgb *= vec3(.81+bed*.44,.75+bed*.48,.69+bed*.48)*(.69+.32*slow+.21*grit+.12*fines+layer);
 float bedding=sin(seam*1.92+.54*sin(seam*.61)+.4*slow);
 float crust=smoothstep(.77,.91,bedding),iron=smoothstep(.42,.65,bed);
 diffuseColor.rgb*=mix(vec3(1.04,1.03,1.01),vec3(.98,.78,.68),iron*.82);
 diffuseColor.rgb*=1.-.22*smoothstep(-.92,-.65,-sin(seam*4.2+.59*slow))*(.25+.75*bed);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.39,.235),crust*(.12+.17*grit));
 diffuseColor.rgb+=vec3(.077,.061,.043)*smoothstep(.74,.92,lump);
 diffuseColor.rgb*=.84+.16*smoothstep(.4,4.,p.y);
 diffuseColor.rgb*=1.-.26*smoothstep(.82,.94,grit);
 `) +
        `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.80,.79),snowCover*smoothstep(.27,.92,vSlope+.17*slow)*(.72+.23*grit));`,
    )
  }
  m.customProgramCacheKey = () => (sand ? 'rippled-sand' : 'conglomerate')
  return m
}
export const rock = natural(mat('#b39279')),
  sand = natural(mat('#caa46f'), true)
const topPoints = [
  [-42, 11],
  [-39, 20],
  [-35, 27],
  [-31, 28],
  [-29, 33],
  [-24, 32],
  [-21, 35],
  [-17, 33],
  [-14, 38],
  [-9, 39],
  [-4, 42],
  [0, 43],
  [6, 44],
  [10, 45],
  [16, 44],
  [20, 43.5],
  [26, 43],
  [29, 41],
  [32, 37],
  [36, 33],
  [39, 25],
  [42, 14],
]
function ht(x: number) {
  let i = 1
  while (i < topPoints.length - 1 && x > topPoints[i][0]) i++
  const [a, b] = topPoints[i - 1],
    [d, e] = topPoints[i]
  return (
    b +
    (e - b) * smooth(Math.max(0, Math.min(1, (x - a) / (d - a)))) +
    (noise(x * 1.6, 1) - 0.5) * 0.85
  )
}
function face(x: number, y: number) {
  const band = y + 0.7 * Math.sin(x * 0.13) + 0.2 * Math.sin(x * 0.37)
  return (
    1.05 +
    (noise(x * 0.25, y * 0.18) - 0.5) * 2.8 +
    (noise(x * 0.86, y * 0.58) - 0.5) * 0.91 +
    Math.tanh(Math.sin(band * 1.74) * 2.8) * 0.37 +
    Math.sin(band * 0.79) * 0.49 +
    Math.max(0, 9 - y) * 0.21 +
    Math.cos(x * 0.47) * 0.68
  )
}
const bounds = [-0.6, 26.5],
  back = -12.1
interface Portal {
  x: number
  w: number
  y: number
  h: number
}
const portals: Portal[] = []
for (const [x, y, w, h] of [
  [-36, 2.2, 3.3, 4.1],
  [-29.6, 2.2, 3.7, 4.6],
  [-23.7, 2.2, 3.8, 4.4],
  [-17.5, 2.2, 3.7, 4.4],
  [-34, 12.4, 3.4, 3.6],
  [-27.5, 12.4, 3.7, 4],
  [-21.3, 12.4, 3.2, 3.8],
  [-15.9, 12.4, 3.4, 4.2],
  [-27.5, 22.7, 3.2, 3.6],
  [-21.5, 22.7, 3.4, 3.6],
  [-15.5, 22.7, 3.2, 4],
  [30.3, 3.2, 3.7, 4.6],
  [36.3, 3.2, 3.3, 4.3],
  [31.4, 15.1, 3.3, 4],
  [36.5, 15.1, 3.2, 3.8],
  [30.3, 25, 2.8, 3.3],
])
  portals.push({ x, y, w, h })
function arch(p: Portal, x: number) {
  const dx = Math.abs((x - p.x) / (p.w * 0.5))
  return p.y + p.h - Math.max(0, dx - 0.38) * p.w * 0.4
}
const soffit = (x: number) => 42.25 - Math.max(0, Math.abs(x - 13) - 7.7) * 0.72
function clippedPlate(
  c: Craft,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  m: T.Material,
  corner = 1.2,
) {
  const shape = new T.Shape(),
    a = w / 2,
    b = d / 2
  shape.moveTo(-a + corner, -b)
  shape.lineTo(a - corner, -b)
  shape.lineTo(a, -b + corner)
  shape.lineTo(a, b - corner)
  shape.lineTo(a - corner, b)
  shape.lineTo(-a + corner, b)
  shape.lineTo(-a, b - corner)
  shape.lineTo(-a, -b + corner)
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 1,
  })
  g.rotateX(-Math.PI / 2)
  c.add(g, m, [x, y, z])
}
function spring(x: number) {
  const u = Math.max(0, Math.min(1, (x - 2.5) / 33))
  return {
    z: 12.5 + Math.sin(u * Math.PI) * 3.7 + 1.7 * u,
    w: Math.sin(Math.PI * u) ** 0.74 * (2.4 + Math.sin(u * 4 + 0.4) * 1.52),
  }
}
export function terrainY(x: number, z: number) {
  const d = spring(x),
    bank =
      x > 2.5 && x < 35.5 ? Math.max(0, Math.min(1, (d.w + 1.05 - Math.abs(z - d.z)) / 1.6)) : 0
  const height =
    0.98 +
    0.36 * Math.sin(0.21 * x + 0.14 * z) +
    0.24 * Math.sin(z * 0.63 + x * 0.15) +
    0.45 * noise(x * 0.23, z * 0.18) +
    0.75 * Math.exp(-Math.pow((x + 30) / 8, 2) - Math.pow((z - 13) / 5, 2))
  return height * (1 - bank) + 0.52 * bank
}
function walnut() {
  const m = mat('#594131', 0.58, 0.035)
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 veneer;\n' + sh.vertexShader
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nveneer=position;',
    )
    sh.fragmentShader = 'varying vec3 veneer;\n' + sh.fragmentShader
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 float g=veneer.y*26.+.32*sin((veneer.x+veneer.z)*.31)+.45*sin(veneer.x*.11);
 diffuseColor.rgb*=.83+.13*sin(g)+.06*sin(g*2.34)+.05*cos(g*.6);`,
    )
  }
  m.customProgramCacheKey = () => 'walnut-veneer'
  return m
}
export function geoScene() {
  const geology = new Craft('Sculpted conglomerate and cave perforations'),
    roof = new Craft('Removable rock strata and caisson'),
    earth = new Craft('Walnut and brass exhibition plinth'),
    galleries = new Craft('Cantilevered cliff galleries'),
    chamber = new Craft('Painted grotto and interior galleries')
  const wall = mural(),
    coffer = ceiling(),
    band = beamPaint(),
    black = mat('#312c24'),
    inner = mat('#795735')
  const cuts = [
    ...new Set([-42, 42, ...bounds, ...portals.flatMap((p) => [p.x - p.w / 2, p.x + p.w / 2])]),
  ].sort((a, b) => a - b)
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i],
      b = cuts[i + 1],
      mid = (a + b) * 0.5,
      main = mid > bounds[0] && mid < bounds[1],
      g = main ? roof : geology
    const row = portals.filter((p) => Math.abs(mid - p.x) < p.w * 0.5).sort((a, b) => a.y - b.y)
    const patch = (lo: (x: number) => number, hi: (x: number) => number, owner: Craft) => {
      const hh = hi(mid) - lo(mid)
      if (hh < 0.05) return
      owner.custom(
        grid(Math.max(2, Math.ceil((b - a) * 1.5)), Math.max(2, Math.ceil(hh * 2.5)), (u, v) => {
          const x = a + u * (b - a),
            y = lo(x) * (1 - v) + hi(x) * v
          return [x, y, face(x, y)]
        }),
        rock,
      )
    }
    let last = (x: number) => 0 * x
    if (main) {
      patch(last, () => 2.0, geology)
      last = soffit
    }
    for (const p of row) {
      patch(last, () => p.y, geology)
      last = (x) => arch(p, x)
    }
    patch(last, ht, g)
    g.custom(
      grid(Math.max(2, Math.ceil((b - a) * 1.5)), 24, (u, v) => {
        const x = a + u * (b - a),
          h = ht(x),
          z = face(x, h) * (1 - v) - 16 * v
        return [x, h + Math.sin(Math.PI * v) * (noise(x * 0.36, z * 0.37) * 1.3 - 0.6) - v * 1.7, z]
      }),
      rock,
    )
    geology.custom(
      grid(
        4,
        10,
        (u, v) => {
          const x = a + u * (b - a),
            y = main ? soffit(x) - 0.6 : ht(x) - 1.7
          return [x, y * v, -16]
        },
        true,
      ),
      rock,
    )
    if (main)
      roof.custom(
        grid(
          4,
          4,
          (u, v) => {
            const x = a + u * (b - a),
              lo = soffit(x) - 0.6
            return [x, lo + (ht(x) - 1.7 - lo) * v, -16]
          },
          true,
        ),
        rock,
      )
    if (main)
      roof.custom(
        grid(
          Math.ceil(b - a) + 2,
          8,
          (u, v) => {
            const x = a + (b - a) * u,
              y = soffit(x)
            return [x, y - 0.6 * v, face(x, y) * (1 - v) + back * v]
          },
          true,
        ),
        rock,
      )
  }
  for (const x of [-42, 42])
    geology.custom(
      grid(22, 25, (u, v) => {
        const y = ht(x) * v
        return [
          x + (x < 0 ? -1 : 1) * Math.sin(pi * u) * Math.sin(pi * v) * 1.3,
          y - 1.7 * u * v,
          face(x, y) * (1 - u) - 16 * u,
        ]
      }),
      rock,
    )
  for (const p of portals) {
    const l = p.x - p.w * 0.5,
      r = p.x + p.w * 0.5,
      z = -1.65
    for (const x of [l, r])
      geology.custom(
        grid(4, 5, (u, v) => {
          const y = p.y + (arch(p, x) - p.y) * v
          return [x, y, z * (1 - u) + face(x, y) * u]
        }),
        inner,
      )
    geology.custom(
      grid(8, 3, (u, v) => {
        const x = l + (r - l) * u,
          y = arch(p, x)
        return [x, y, z + (face(x, y) - z) * v]
      }),
      inner,
    )
    geology.custom(
      grid(4, 2, (u, v) => {
        const x = l + (r - l) * u
        return [x, p.y, z + (face(x, p.y) - z) * v]
      }),
      inner,
    )
    geology.block(black, [p.x, p.y + p.h * 0.49, z], [p.w, p.h, 0.2])
    geology.block(P.wood, [p.x, p.y + p.h * 0.72, z + 0.4], [p.w * 0.75, 0.19, 0.21])
    for (const s of [-1, 1])
      geology.block(
        P.cedar,
        [p.x + s * p.w * 0.32, p.y + p.h * 0.35, z + 0.3],
        [0.15, p.h * 0.72, 0.3],
      )
  }
  // Sidewalls recede behind the cut plane, carrying painted registers to the roof.
  for (const x of bounds) {
    geology.custom(
      grid(14, 45, (u, v) => {
        const y = 2 + v * (soffit(x) - 2),
          zf = face(x, y)
        return [x, y, back + (zf - back) * u]
      }),
      inner,
    )
    panel(chamber, wall, [x + (x < 0 ? 0.04 : -0.04), 20.8, -6.2], 11.9, 37.4, [
      0,
      x < 0 ? Math.PI / 2 : -Math.PI / 2,
      0,
    ])
  }
  panel(chamber, wall, [12.95, 20.6, back + 0.07], 27.15, 38.1)
  chamber.block(P.stone, [12.95, 2.05, -5.1], [27.2, 0.45, 14.5])
  // A tipped section through the recessed caisson preserves a view of its painted soffit.
  const tilt = 1.035,
    cp = new T.Vector3(12.95, 38.76, -5.63),
    orient = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), tilt)
  const pos = (x: number, y: number, d: number) =>
    new T.Vector3(x, y, d).applyQuaternion(orient).add(cp).toArray() as V
  panel(roof, coffer, pos(0, 0, 0), 25.8, 12.6, [tilt, 0, 0])
  for (let j = 0; j < 4; j++) {
    const w = 25.7 - j * 2.32,
      h = 12.6 - j * 1.06,
      d = 0.18 + j * 0.11
    for (const k of [-1, 1]) {
      roof.add(
        new T.BoxGeometry(w, 0.26, 0.39),
        j % 2 ? P.red : P.cyan,
        pos(0, k * h * 0.5, d),
        [1, 1, 1],
        orient,
      )
      roof.add(
        new T.BoxGeometry(0.32, h, 0.39),
        j % 2 ? P.red : P.cyan,
        pos(k * w * 0.5, 0, d),
        [1, 1, 1],
        orient,
      )
      roof.rod(
        P.gold,
        pos(-w * 0.5, k * h * 0.5, d + 0.22),
        pos(w * 0.5, k * h * 0.5, d + 0.22),
        0.064,
      )
    }
  }
  for (const x of bounds) {
    roof.custom(
      grid(14, 6, (u, v) => {
        const lo = soffit(x),
          hi = ht(x)
        return [x, lo + (hi - lo) * v - u * 1.1, face(x, lo) * (1 - u) - 16 * u]
      }),
      rock,
    )
  }
  panel(roof, band, [12.95, 41.49, 0.58], 25.4, 0.6)
  // Upper-window beam sockets and supporting members, revealed on dismantling.
  for (const y of [8.7, 15.6, 22.5, 29.4, 36.3]) {
    for (const x of [-0.2, 2.4]) {
      chamber.block(P.wood, [x, y, -0.2], [0.47, 0.49, 6.5])
      chamber.block(P.gold, [x, y, 3.1], [0.5, 0.51, 0.13])
    }
  }
  for (let k = 0; k < 3; k++) {
    const y = 8.3 + k * 9.3
    walkway(chamber, [0.65, y, -10.7], [0.65, y, 0.9], 1.6)
    walkway(chamber, [24.9, y, -10.7], [24.9, y, 0.9], 1.6)
    walkway(chamber, [1.3, y, -10.6], [24.5, y, -10.6], 1.42)
    for (const x of [0.55, 25])
      for (const z of [-9, -5, -1])
        chamber.rod(P.wood, [x, y - 2.2, z - 1], [x, y - 0.28, z + 0.5], 0.18)
    if (k < 2) {
      const x = k % 2 ? 23.6 : 1.85
      walkway(chamber, [x, y, 1.1], [x, y + 9.3, -10.6], 1.25)
    }
  }
  for (const [x0, x1, y, z] of [
    [-38, -7, 2.23, 3.88],
    [-36, -7.2, 12.45, 3.82],
    [-30, -7.3, 22.72, 3.2],
    [27.1, 38.6, 3.22, 3.84],
    [27.2, 38, 15.12, 3.64],
    [27.1, 33, 25.03, 2.94],
  ]) {
    walkway(galleries, [x0, y, z], [x1, y, z], 1.9)
    for (let x = x0 + 0.45; x < x1; x += 3.1) {
      galleries.rod(P.wood, [x, y - 0.25, z + 0.96], [x, y - 2.3, z - 1.52], 0.2)
      galleries.block(P.end, [x, y - 0.24, z], [0.24, 0.28, 2.3])
    }
  }
  walkway(galleries, [-37, 2.23, 5.5], [-26, 12.45, 5.5], 1.46)
  walkway(galleries, [-28, 12.45, 5.1], [-17, 22.72, 4.8], 1.4)
  for (const [x, y] of [
    [-37, 2.23],
    [-26, 12.45],
    [-28, 12.45],
    [-17, 22.72],
  ])
    walkway(galleries, [x, y, 3.6], [x, y, 5.45], 1.45, false)
  clippedPlate(earth, 0, 1, 91, 43, -2.65, 0.62, P.dark, 1.6)
  clippedPlate(earth, 0, 1, 90.8, 42.8, -2.01, 0.16, P.gold, 1.6)
  clippedPlate(earth, 0, 1, 90.7, 42.7, -1.81, 1.65, walnut(), 1.5)
  clippedPlate(earth, 0, 1, 90.8, 42.8, -0.25, 0.16, P.gilt, 1.5)
  clippedPlate(earth, 0, 1, 90.65, 42.64, -0.06, 0.54, P.wood, 1.45)
  const terrain = grid(160, 79, (u, v) => {
    const x0 = (u - 0.5) * 90,
      z = 22.2 - v * 42.4,
      clip = Math.max(0, 1.5 - Math.min(v, 1 - v) * 42.4),
      x = x0 - Math.sign(x0) * clip * Math.max(0, (Math.abs(x0) - 43) / 2)
    const edge = Math.min(1, Math.min(u, 1 - u) * 55, Math.min(v, 1 - v) * 32)
    return [x, 0.49 + edge * (terrainY(x, z) - 0.49), z]
  })
  earth.custom(terrain, sand)
  stoneStep(earth, -8.4, 0.95, 17.4, 10.2, 6, 0.25, 0.49)
  for (let i = 0; i < 1080; i++) {
    const x = (rng() - 0.5) * 87,
      z = -17 + rng() * 37,
      sz = 0.045 + rng() ** 3 * 0.65
    if (x > 0 && x < 35 && z > 7 && z < 19) continue
    earth.add(
      pebble,
      P.stone,
      [x, terrainY(x, z) + sz * 0.12, z],
      [sz * 1.4, sz * 0.6, sz],
      [rng(), rng() * 6, rng()],
      new T.Color().setScalar(0.7 + rng() * 0.47),
    )
  }
  const plaque = canvas(1024, 86),
    pc = plaque.getContext('2d')!
  pc.fillStyle = '#514334'
  pc.fillRect(0, 0, 1024, 86)
  pc.strokeStyle = '#b79b65'
  pc.lineWidth = 3
  pc.strokeRect(5, 5, 1014, 76)
  pc.font = '36px "Songti SC",serif'
  pc.fillStyle = '#e3c38b'
  pc.textAlign = 'center'
  pc.fillText('莫 高 窟　第 九 十 六 窟　 ·　 CAVE 096', 512, 56)
  for (const x of [19, 1005]) {
    pc.beginPath()
    pc.arc(x, 43, 5, 0, TAU)
    pc.fill()
  }
  panel(earth, painted(plaque, 0.1), [0, -0.96, 22.46], 19, 1.45)
  const water = new T.ShaderMaterial({
    uniforms: {
      clock: waterClock,
      night: waterNight,
      mirrorVP: waterMirror,
      reflection: reflectedScene,
    },
    vertexShader: `uniform mat4 mirrorVP;varying vec3 p;varying vec2 st;varying vec4 mirrored;
  void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xyz;st=uv;mirrored=mirrorVP*world;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader: `varying vec3 p;varying vec2 st;varying vec4 mirrored;uniform float clock,night;uniform sampler2D reflection;
  void main(){float wave=sin(p.x*2.1+p.z*6.2+clock*.63+sin(p.z*.9)),crossWave=sin(p.x*1.3-p.z*4.+clock*.42);
  float gleam=smoothstep(.52,.98,wave*crossWave),edge=abs(2.*st.y-1.),pale=.45+.42*sin(p.x*.16+p.z*.41);
  vec3 col=mix(vec3(.018,.073,.072),vec3(.065,.16,.137),pale);
  vec2 projected=mirrored.xy/max(abs(mirrored.w),1e-5)*.5+.5;
  vec4 reflected=texture2D(reflection,clamp(projected+vec2(wave*.0027,crossWave*.004),vec2(.001),vec2(.999)));
  col=mix(col,min(reflected.rgb,vec3(.86)),reflected.a*(.47-.17*edge));
  col+=vec3(.23,.18,.083)*gleam*(.26+.4*pale);col=mix(col,col*vec3(.44,.56,.75),night);
  float shallow=smoothstep(.69,1.,edge);col=mix(col,vec3(.23,.19,.099),shallow*.43);
  gl_FragColor=vec4(col,.95-.32*shallow);
  #include <colorspace_fragment>
  }`,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  const xz = (u: number, v: number): V => {
    const x = 2.5 + u * 33,
      { z, w } = spring(x)
    return [x, 0.99, z + w * v]
  }
  earth.custom(
    grid(100, 11, (u, v) => xz(u, v * 2 - 1)),
    water,
  )
  for (let i = 0; i < 110; i++) {
    const u = rng(),
      p = xz(u, i % 2 ? 1 : -1),
      s = 0.09 + rng() * 0.24
    earth.add(pebble, P.stone, p, [s * 1.5, s * 0.53, s], [0, rng() * 6, 0])
  }
  const sh = canvas(128, 128),
    ctx = sh.getContext('2d')!,
    gr = ctx.createRadialGradient(64, 64, 8, 64, 64, 64)
  gr.addColorStop(0, 'rgba(13,13,8,.8)')
  gr.addColorStop(0.57, 'rgba(18,14,8,.52)')
  gr.addColorStop(1, 'rgba(18,14,8,0)')
  ctx.fillStyle = gr
  ctx.fillRect(0, 0, 128, 128)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(124, 72),
    new T.MeshBasicMaterial({ map: tex(sh), transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0, -2.83, 1)
  return {
    geology: geology.flush(),
    roof: roof.flush(),
    earth: earth.flush(),
    galleries: galleries.flush(),
    chamber: chamber.flush(),
    shadow,
    band,
  }
}
const pi = Math.PI
