import * as T from 'three'
import { C, cos, sin, rng, geo, make, time, surge, tau, PI, glslNoise } from './art'
import { ground, river, width } from './valley'
export function autumn(scene: T.Scene) {
  const vertices = [0, 0, 0.082],
    idx: number[] = [],
    colors = [1, 0.67, 0.39]
  const side = [
    [0.031, -1.09],
    [0.047, -0.42],
    [0.59, -0.54],
    [0.498, -0.34],
    [0.776, -0.23],
    [0.599, -0.134],
    [1.01, 0.29],
    [0.596, 0.222],
    [0.71, 0.492],
    [0.32, 0.241],
    [0.413, 0.81],
    [0.184, 0.629],
    [0, 1.32],
  ]
  const outline = [
    ...side,
    ...side
      .slice(0, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
  ]
  outline.forEach(([x, y], i) => {
    vertices.push(x, y, -0.23 * x * x + 0.086 * sin(y * 9))
    idx.push(0, i + 1, i === outline.length - 1 ? 1 : i + 2)
    colors.push(1, i % 2 ? 0.55 : 0.98, 0.32)
  })
  let m = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
    leaf = geo(vertices, idx, [], colors)
  let airborne = new T.InstancedMesh(leaf, m, 444),
    fallen = new T.InstancedMesh(leaf, m, 1900)
  airborne.frustumCulled = false
  scene.add(airborne, fallen)
  let r = rng(28305),
    o = new T.Object3D()
  function color() {
    return C([0xe9360a, 0xff8210, 0xb91806, 0xfa4609, 0xef260b, 0xfdb32c][Math.floor(r() * 6)])
  }
  for (let i = 0; i < fallen.count; i++) {
    let z = r() * 24 - 9,
      x = (r() - 0.5) * 27
    if (Math.abs(x - river(z)) < width(z) + 0.15) x += width(z) + 0.73
    o.position.set(x, ground(x, z) + 0.063, z)
    o.rotation.set(PI / 2 + 0.31 * r(), r() * 0.18, tau * r())
    o.scale.setScalar(0.041 + 0.088 * r())
    o.updateMatrix()
    fallen.setMatrixAt(i, o.matrix)
    fallen.setColorAt(i, color())
  }
  const parts = Array.from({ length: airborne.count }, (_, i) => {
    airborne.setColorAt(i, color().multiplyScalar(0.89 + 0.56 * r()))
    return { f: r(), x: 35 * r() - 18, z: 31 * r() - 14, k: 0.042 + r() ** 2 * 0.102, w: r() * 0.56 + 0.39 }
  })
  const waveMat = new T.ShaderMaterial({
    uniforms: { surge, t: time },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float t,surge;varying vec2 u;${glslNoise}
 void main(){vec2 p=2.*u-1.;float f=fbm(p*5.+t*.38),d=length(p)+.17*(f-.5);float a=1.-smoothstep(.02,.135,abs(d-.74));float k=1.-smoothstep(.0,.017,abs(d-.75));
 gl_FragColor=vec4(mix(vec3(.28,.94,.91),vec3(1.,.74,.26),f),surge*(k*.207+a*.32)*smoothstep(.17,.74,f));}`,
  })
  let rings = Array.from({ length: 3 }, () => make(scene, new T.PlaneGeometry(2, 2), waveMat, false))
  return (p: number) => {
    let t = time.value,
      s = surge.value
    parts.forEach(({ x, z, f, k, w }, i) => {
      let v = (f + t * w * 0.069) % 1,
        y = 17 * (1 - v)
      let a = f * tau + t * 0.37 + Math.PI * 5 * p
      let spiral = i >= 305
      if (spiral) {
        let d = 2.4 + 6.7 * f
        o.position.set(
          4 + cos(a + i) * d,
          2 + f * 6 + 1.26 * sin(a * 0.76 + i),
          5.32 + sin(a + i) * d * 0.69,
        )
      } else o.position.set(x + 2 * sin(t * w + f * tau) + 2 * s * cos(a), y, z + 1.34 * cos(t * 0.34 + i))
      o.rotation.set(i + t * w * 2, i + t * 0.77, i + sin(t * w) * 1.9)
      o.scale.setScalar(k * (spiral ? s * 1.26 : Math.min(1, v * 14, (1 - v) * 11)))
      o.updateMatrix()
      airborne.setMatrixAt(i, o.matrix)
    })
    airborne.instanceMatrix.needsUpdate = true
    rings.forEach((o, i) => {
      o.visible = s > 0.005
      o.position.set(4.2, 4.38 + i * 0.68, 5.13)
      o.rotation.set(-PI / 2 + 0.21 * sin(4 * p + i), 0.27 * cos(6 * p + i), i * 1.3)
      o.scale.set(3.6 + i * 1.95 + p * 2, 2.86 + i * 1.18, 1)
    })
  }
}
