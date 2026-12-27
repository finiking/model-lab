import { T, G, m, box, rod, mesh, geo, group, rand, pick, paint, cylinder, curved, canvasTex } from './model'
import { snowRoof, snowCap } from './town'
export const snowAmount = { value: 0 }
export function seasonalSurfaces() {
  for (const mat of [snowRoof, snowCap, m.tile, m.tile2, m.stone, m.stone2, m.darkstone]) {
    mat.onBeforeCompile = (s) => {
      s.uniforms.snowAmount = snowAmount
      s.vertexShader = 'varying vec3 snowP;varying float snowUp;\n' + s.vertexShader
      s.fragmentShader =
        'uniform float snowAmount;varying vec3 snowP;varying float snowUp;\n' + s.fragmentShader
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  vec4 sp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  sp=instanceMatrix*sp;
  #endif
  snowP=(modelMatrix*sp).xyz;snowUp=inverseTransformDirection(normalize(transformedNormal),viewMatrix).y;`,
      )
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float drift=.48+.17*sin(snowP.x*2.43+snowP.z*.7)+.11*sin(snowP.z*4.4-snowP.x*.8)+.07*sin(snowP.x*13.3+snowP.z*8.);
  float cover=smoothstep(-.07,.23,snowP.y)*smoothstep(.19,.76,snowUp)*smoothstep(.13,.72,drift);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.73,.71),cover*snowAmount);`,
      )
    }
  }
}
export function studioEnvironment(scene: T.Scene, renderer: T.WebGLRenderer) {
  const t = canvasTex(512, 256, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, '#c5d0d0')
    sky.addColorStop(0.29, '#e5e9e4')
    sky.addColorStop(0.47, '#c0cecb')
    sky.addColorStop(0.52, '#596761')
    sky.addColorStop(0.58, '#81867c')
    sky.addColorStop(1, '#b6ada1')
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 256)
    const area = c.createRadialGradient(157, 64, 0, 157, 64, 94)
    area.addColorStop(0, 'rgba(255,250,234,1)')
    area.addColorStop(1, 'rgba(255,252,239,0)')
    c.fillStyle = area
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = 'rgba(242,244,235,.64)'
    c.fillRect(317, 80, 127, 32)
    c.fillStyle = 'rgba(59,74,71,.22)'
    c.fillRect(320, 135, 145, 10)
  })
  t.mapping = T.EquirectangularReflectionMapping
  const gen = new T.PMREMGenerator(renderer)
  scene.environment = gen.fromEquirectangular(t).texture
  scene.environmentIntensity = 0.43
  gen.dispose()
  t.dispose()
}
export function garden(p: G) {
  const greens = ['#788b68', '#889a73', '#a4ad7d', '#6b806a'].map((x) => paint(x))
  function grass(x: number, y: number, z: number, size: number) {
    const ps: number[] = [],
      id: number[] = []
    for (let k = 0; k < 23; k++) {
      const a = rand(0, 6.28),
        r = rand(0.01, 0.21) * size,
        xx = x + r * Math.cos(a),
        zz = z + r * Math.sin(a),
        w = rand(0.014, 0.047) * size,
        h = rand(0.16, 0.4) * size,
        dx = rand(0.06, 0.22) * Math.cos(a) * size,
        dz = rand(0.06, 0.22) * Math.sin(a) * size,
        ix = ps.length / 3
      ps.push(
        xx - w,
        y,
        zz,
        xx + w,
        y,
        zz,
        xx + dx * 0.4 + w * 0.6,
        y + h * 0.69,
        zz + dz * 0.4,
        xx + dx * 0.4 - w * 0.6,
        y + h * 0.69,
        zz + dz * 0.4,
        xx + dx,
        y + h,
        zz + dz,
      )
      id.push(ix, ix + 1, ix + 2, ix, ix + 2, ix + 3, ix + 3, ix + 2, ix + 4)
    }
    const mat = pick(greens)
    mat.side = T.DoubleSide
    mesh(p, geo(ps, id), mat)
  }
  for (const [x, z] of [
    [-14.7, 6.74],
    [13.73, 6.86],
    [-15.75, 1.0],
    [-4.88, 0.93],
    [9.62, 0.76],
    [15.42, 0.7],
  ]) {
    for (let k = 0; k < 19; k++) {
      const a = rand(0, 6.28),
        r = rand(0.12, 0.57)
      grass(x + r * Math.cos(a), 0.42, z + r * 0.64 * Math.sin(a), rand(0.65, 1.22))
    }
  }
  for (const [x, z] of [
    [-12.3, 0.82],
    [-5.5, 0.82],
    [0.55, 0.65],
    [3.9, 0.62],
    [8.95, 0.87],
    [11.32, 0.85],
  ]) {
    const pot = group(p, x, 0.42, z)
    cylinder(pot, 0, 0.17, 0, 0.2, 0.14, 0.31, m.darkstone, 13)
    cylinder(pot, 0, 0.33, 0, 0.221, 0.212, 0.065, m.stone2, 14)
    for (let k = 0; k < 6; k++) grass(x + rand(-0.1, 0.1), 0.74, z + rand(-0.08, 0.08), rand(0.65, 1.2))
  }
  for (const x of [-13.62, 5.77]) {
    const z = 2.1
    for (let j = 0; j < 5; j++)
      box(p, x, 0.33 - j * 0.095, z + j * 0.18, 1.23, 0.18, 0.24, pick([m.stone, m.stone2]))
    rod(p, [x - 0.68, 0.47, z], [x - 0.68, -0.05, z + 0.72], 0.057, m.darkstone)
  }
  for (const [x, z] of [
    [-7.86, 2.52],
    [8.21, 2.17],
    [-11.33, 6.07],
    [10.7, 6.08],
  ]) {
    cylinder(p, x, 0.62, z, 0.068, 0.095, 0.46, m.wood)
    curved(
      p,
      [
        [x - 0.26, 0.47, z],
        [x - 0.08, 0.44, z + 0.13],
        [x + 0.1, 0.47, z + 0.08],
        [x + 0.17, 0.47, z - 0.11],
        [x + 0.05, 0.46, z - 0.17],
      ],
      0.028,
      m.bamboo,
      15,
    )
  }
}
