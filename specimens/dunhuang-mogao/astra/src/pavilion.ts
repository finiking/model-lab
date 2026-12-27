import * as T from 'three'
import {
  Craft,
  grid,
  palette as P,
  mat,
  lathe,
  panel,
  walkway,
  rail,
  glow,
  canvas,
  tex,
  pi,
  type V,
  tube,
} from './craft'
import { snowCover } from './geology'
export const lanternLight = glow('#eaaa4b', 1.2),
  wick = glow('#ffd489', 1.7)
function silk() {
  const cv = canvas(256, 128),
    c = cv.getContext('2d')!
  c.fillStyle = '#e5a75a'
  c.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 16; i++) {
    c.fillStyle = '#b97d43'
    c.fillRect(i * 16, 0, 2.5, 128)
  }
  for (let y = 0; y < 128; y += 4) {
    c.fillStyle = '#9d67352b'
    c.fillRect(0, y, 256, 1)
  }
  const t = tex(cv)
  return new T.MeshStandardMaterial({
    map: t,
    emissiveMap: t,
    emissive: '#ffac63',
    emissiveIntensity: 0.75,
    roughness: 0.9,
  })
}
const silkMat = silk(),
  radianceQuad = new T.PlaneGeometry(1, 1)
export const lampNight = { value: 0 },
  lampPulse = { value: 0 }
const radiance = new T.ShaderMaterial({
  uniforms: { night: lampNight, pulse: lampPulse },
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader: `varying vec2 st;void main(){st=uv-.5;vec4 center;vec2 extent;
 #ifdef USE_INSTANCING
 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);extent=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
 #else
 center=modelViewMatrix*vec4(0.,0.,0.,1.);extent=vec2(1.);
 #endif
 gl_Position=projectionMatrix*(center+vec4(position.xy*extent,0.,0.));}`,
  fragmentShader: `varying vec2 st;uniform float night,pulse;void main(){float r=length(st)*2.;float a=exp(-r*r*5.4)*(1.-smoothstep(.64,1.,r));gl_FragColor=vec4(1.,.54,.18,a*(.067+night*.235+pulse*.13));}`,
})
function aura(c: Craft, p: V, w: number) {
  c.add(radianceQuad, radiance, p, [w, w, 1])
}
export function lantern(c: Craft, x: number, y: number, z: number, s = 0.7) {
  aura(c, [x, y, z + 0.24 * s], 3.6 * s)
  c.rod(P.gold, [x, y + 0.64 * s, z], [x, y + 0.99 * s, z], 0.033 * s)
  c.ell(silkMat, [x, y, z], [0.37 * s, 0.54 * s, 0.37 * s])
  c.block(P.wood, [x, y + 0.47 * s, z], [0.52 * s, 0.11 * s, 0.52 * s])
  c.block(P.gold, [x, y - 0.47 * s, z], [0.45 * s, 0.1 * s, 0.45 * s])
  c.rod(P.red, [x, y - 0.48 * s, z], [x, y - 0.87 * s, z], 0.043 * s)
}
export function lamp(c: Craft, x: number, y: number, z: number, s = 1) {
  aura(c, [x, y + 1.1 * s, z + 0.14 * s], 2.6 * s)
  c.add(
    lathe(
      [
        [0.36, 0],
        [0.4, 0.12],
        [0.18, 0.19],
        [0.13, 0.68],
        [0.34, 0.78],
        [0.43, 0.88],
        [0.31, 0.92],
      ],
      20,
    ),
    P.gold,
    [x, y, z],
    [s, s, s],
  )
  c.ell(wick, [x, y + 1.08 * s, z], [0.1 * s, 0.29 * s, 0.1 * s])
}
function snowy(m: T.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    s.uniforms.snowCover = snowCover
    s.fragmentShader = 'uniform float snowCover;\n' + s.fragmentShader
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.73,.72),snowCover*.73);',
    )
  }
  m.customProgramCacheKey = () => 'roof-snow'
}
snowy(P.tile)
snowy(P.rib)
export function pavilion(band: T.Material) {
  const c = new Craft('Nine-storey timber cave facade'),
    cx = -9.25,
    cz = 7.45
  const stone = mat('#c6a276'),
    roofRidge = mat('#617471', 0.6, 0.13),
    pane = mat('#473928'),
    vermilion = P.red
  const heights = [5.95, 5.3, 4.8, 4.55, 4.25, 3.95, 3.55, 3.32, 3.1],
    widths = [24.7, 22.5, 20.0, 17.75, 16.3, 14.7, 13.25, 11.95, 10.05]
  const endTile = new T.SphereGeometry(1, 8, 5)
  const bells: V[] = [],
    levels: number[] = []
  let floor = 2.65
  c.block(stone, [cx, 1.94, cz], [23.1, 1.5, 13.4])
  c.block(P.cream, [cx, 2.57, cz], [23.5, 0.27, 13.8])
  for (let tier = 0; tier < 9; tier++) {
    const w = widths[tier] * 0.5,
      d = (13.95 - tier * 0.68) * 0.5,
      h = heights[tier],
      xw = w * 0.77,
      zd = d * 0.73,
      ey = floor + h - 1.06,
      rise = tier === 8 ? 2.5 : 2.18 - tier * 0.073
    levels.push(ey)
    c.block(P.wood, [cx, floor + 0.12, cz], [xw * 2 + 0.7, 0.28, zd * 2 + 0.6])
    c.block(
      P.darkRed,
      [cx, floor + 0.17 + (h - 1.4) / 2, cz - 0.18],
      [xw * 1.97, h - 1.37, zd * 1.75],
    )
    const count = tier < 2 ? 7 : tier < 5 ? 5 : 3
    for (const side of [-1, 1]) {
      const z = cz + side * zd
      for (let k = 0; k <= count; k++) {
        const x = cx - xw + (2 * xw * k) / count
        c.rod(vermilion, [x, floor + 0.1, z], [x, ey - 0.12, z], tier < 3 ? 0.235 : 0.185)
        c.block(P.stone, [x, floor + 0.28, z], [0.56, 0.36, 0.56])
        for (let j = 0; j < 3; j++) {
          const yy = ey - 0.8 + j * 0.23
          c.block(j === 1 ? P.cyan : P.cedar, [x, yy, z], [0.55 + j * 0.33, 0.18, 0.43 + j * 0.16])
          c.block(
            j === 1 ? P.red : P.cyan,
            [x, yy + 0.08, z + 0.03],
            [0.3 + j * 0.13, 0.16, 0.72 + j * 0.22],
          )
        }
        if (k === count) continue
        const bw = (2 * xw) / count,
          px = x + bw * 0.5,
          ph = h - 2.3
        c.block(pane, [px, floor + 1 + ph * 0.48, z - side * 0.13], [bw * 0.83, ph, 0.14])
        for (let j = 0; j < 5; j++) {
          const xx = px + bw * 0.15 * (j - 2)
          c.block(P.red, [xx, floor + 1 + ph * 0.48, z + side * 0.035], [0.065, ph, 0.08])
        }
        for (let j = 0; j < 4; j++)
          c.block(
            j === 0 ? P.end : P.red,
            [px, floor + 1 + (ph * j) / 3, z + side * 0.061],
            [bw * 0.83, 0.075, 0.09],
          )
        c.block(P.red, [px, floor + 0.54, z + side * 0.01], [bw * 0.8, 0.74, 0.13])
        c.block(P.gold, [px + bw * 0.14, floor + 0.8, z + side * 0.16], [0.06, 0.12, 0.055])
      }
      c.block(P.cedar, [cx, ey - 0.28, z], [xw * 2 + 1, 0.29, 0.56])
      panel(c, band, [cx, ey - 0.23, z + side * 0.33], xw * 2 + 0.8, 0.33, [
        0,
        side > 0 ? 0 : pi,
        0,
      ])
    }
    for (const side of [-1, 1]) {
      const x = cx + side * xw
      for (let k = 1; k <= 3; k++) {
        const z = cz - zd + (2 * zd * k) / 4
        c.rod(vermilion, [x, floor + 0.12, z], [x, ey - 0.1, z], 0.19)
        c.block(P.cyan, [x, ey - 0.57, z], [0.84, 0.24, 0.69])
        c.block(P.end, [x, ey - 0.33, z], [1.05, 0.24, 0.93])
      }
      c.block(P.cedar, [x, ey - 0.22, cz], [0.7, 0.28, zd * 2 + 0.7])
    }
    const fn = (face: number, u: number, v: number): V => {
      const fx = w + (w * (tier === 8 ? 0.42 : 0.63) - w) * v,
        fz = d + (d * (tier === 8 ? 0.035 : 0.57) - d) * v,
        amp = 0.78 + 0.5 * (tier === 8 ? 1 : 0)
      const yy = ey + rise * v ** 1.8 + amp * Math.abs(u) ** 5.5 * (1 - v) ** 1.65
      return face < 2
        ? [cx + fx * u, yy, cz + (face === 0 ? 1 : -1) * fz]
        : [cx + (face === 2 ? 1 : -1) * fx, yy, cz + u * fz]
    }
    for (let face = 0; face < 4; face++) {
      const geo = grid(30, 7, (a, b) => fn(face, a * 2 - 1, b), face === 1 || face === 2)
      P.tile.side = T.DoubleSide
      c.custom(geo, P.tile)
      const n = Math.floor(((face < 2 ? w : d) * 2) / 0.39)
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1
        let a = fn(face, u, 0)
        for (let s = 1; s <= 4; s++) {
          const b = fn(face, u, s / 4)
          c.rod(i % 5 === 2 ? roofRidge : P.rib, a, b, tier < 3 ? 0.093 : 0.074)
          a = b
        }
        const e = fn(face, u, 0)
        c.add(endTile, roofRidge, e, [0.113, 0.109, 0.112])
      }
      for (let i = 0; i < 26; i++) {
        const a = fn(face, i / 13 - 1, 0),
          b = fn(face, (i + 1) / 13 - 1, 0)
        c.rod(P.gold, [a[0], a[1] - 0.11, a[2]], [b[0], b[1] - 0.11, b[2]], 0.073)
      }
    }
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const a = fn(j > 0 ? 0 : 1, i, 0),
          tip: V = [a[0] + i * 0.49, a[1] + 0.58, a[2] + j * 0.32]
        c.path(
          roofRidge,
          [fn(j > 0 ? 0 : 1, i, 1), fn(j > 0 ? 0 : 1, i, 0.58), fn(j > 0 ? 0 : 1, i, 0.16), a, tip],
          0.13,
          12,
        )
        c.ell(P.gold, tip, [0.12, 0.22, 0.13])
        c.rod(P.gold, [a[0], a[1] - 0.1, a[2]], [a[0], a[1] - 0.44, a[2]], 0.025)
        bells.push([a[0], a[1] - 0.44, a[2]])
      }
    c.block(
      P.tile,
      [cx, ey + rise - 0.06, cz],
      [w * (tier === 8 ? 0.85 : 1.26), 0.17, d * (tier === 8 ? 0.08 : 1.14)],
    )
    if (tier < 8) {
      const nextW = widths[tier + 1] * 0.41
      for (const s of [-1, 1])
        rail(
          c,
          [cx - nextW, floor + h + 0.2, cz + s * zd * 0.86],
          [cx + nextW, floor + h + 0.2, cz + s * zd * 0.86],
          0.64,
          1.0,
        )
    }
    if (tier < 7)
      for (const s of [-1, 1])
        lantern(c, cx + s * xw * 0.85, ey - 1.48, cz + zd + 0.56, tier < 2 ? 1.35 : 0.97)
    // Bidirectional floor joists connect the facade to the cutaway galleries.
    if ([1, 3, 5].includes(tier))
      walkway(
        c,
        [cx + xw * 0.56, floor + 0.1, cz - zd],
        [0.65, 8.3 + ((tier - 1) / 2) * 9.3, 0.85],
        1.3,
      )
    floor += h
  }
  const apex = levels[8] + 2.54
  c.rod(roofRidge, [cx - 2.35, apex, cz], [cx + 2.35, apex, cz], 0.24)
  c.add(
    lathe(
      [
        [0.82, 0],
        [0.85, 0.16],
        [0.51, 0.28],
        [0.4, 0.55],
        [0.55, 0.72],
        [0.48, 0.95],
        [0.22, 1.13],
        [0.41, 1.35],
        [0.22, 1.66],
        [0.11, 1.76],
        [0.07, 2.22],
        [0, 2.49],
      ],
      32,
    ),
    P.gilt,
    [cx, apex, cz],
  )
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      c.path(
        P.gold,
        [
          [cx, apex + 1.45, cz],
          [cx + s * 1.0, apex + 0.48, cz + t * 0.4],
          [cx + s * 2.7, apex - 0.03, cz + t * 0.87],
          [cx + s * 4.9, levels[8] + 0.84, cz + t * 4.16],
        ],
        0.026,
        15,
        4,
      )
  const cv = canvas(384, 128),
    ctx = cv.getContext('2d')!
  ctx.fillStyle = '#2d3c35'
  ctx.fillRect(0, 0, 384, 128)
  ctx.strokeStyle = '#d0a65d'
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 372, 116)
  ctx.fillStyle = '#e7c887'
  ctx.font = 'bold 79px "Songti SC",serif'
  ctx.textAlign = 'center'
  ctx.fillText('九 层 楼', 192, 90)
  const sign = new T.MeshStandardMaterial({ map: tex(cv) })
  panel(c, sign, [cx, levels[0] - 0.72, cz + 5.62], 3.85, 1.26)
  const root = c.flush(),
    bellGeo = lathe(
      [
        [0.04, -0.43],
        [0.21, -0.4],
        [0.23, -0.33],
        [0.18, -0.28],
        [0.14, -0.1],
        [0.08, -0.03],
        [0.03, 0],
      ],
      20,
    ),
    bellMesh = new T.InstancedMesh(bellGeo, P.gilt, bells.length),
    clappers = new T.InstancedMesh(tube, P.gold, bells.length),
    obj = new T.Object3D()
  root.add(bellMesh, clappers)
  const animate = (t: number, cer: number) => {
    bells.forEach(([x, y, z], i) => {
      const a = Math.sin(t * (2 + cer * 0.33) + i) * (0.055 + 0.37 * cer)
      obj.position.set(x, y, z)
      obj.rotation.set(a * 0.36, 0, a)
      obj.scale.set(1, 1, 1)
      obj.updateMatrix()
      bellMesh.setMatrixAt(i, obj.matrix)
      obj.position.x += Math.sin(a) * 0.45
      obj.position.y -= Math.cos(a) * 0.47
      obj.scale.set(0.045, 0.27, 0.045)
      obj.updateMatrix()
      clappers.setMatrixAt(i, obj.matrix)
    })
    bellMesh.instanceMatrix.needsUpdate = true
    clappers.instanceMatrix.needsUpdate = true
  }
  const climate = (night: boolean) => {
    pane.emissive.set(night ? '#dc8d35' : '#231708')
    pane.emissiveIntensity = night ? 0.73 : 0.17
    silkMat.emissiveIntensity = night ? 1.44 : 0.63
    lampNight.value = night ? 1 : 0
  }
  animate(0, 0)
  return { root, animate, climate }
}
