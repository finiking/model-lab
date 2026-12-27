import * as T from 'three'
import { canvas, V, rand, between } from './craft'
import { steamSources } from './life'
export type Weather = 'rain' | 'sun' | 'snow'
export function backdrop(weather: Weather) {
  const W = 1600,
    H = 900,
    c = canvas(W, H),
    a = c.getContext('2d')!
  const palette =
    weather === 'rain'
      ? ['#151822', '#222331', '#51414b', '#362e3a', '#2d2a36', '#25242f', '#15151f']
      : weather === 'snow'
        ? ['#1e2839', '#2e3544', '#524956', '#3d414e', '#333745', '#2b303f', '#1c202c']
        : ['#334546', '#677a77', '#d2ae86', '#859187', '#738182', '#5a696a', '#383f43']
  const sky = a.createLinearGradient(0, 0, W * 0.2, H)
  sky.addColorStop(0, palette[0])
  sky.addColorStop(0.53, palette[1])
  sky.addColorStop(1, palette[6])
  a.fillStyle = sky
  a.fillRect(0, 0, W, H)
  const light = a.createRadialGradient(W * 0.6, H * 0.45, 0, W * 0.6, H * 0.45, W * 0.57)
  light.addColorStop(0, palette[2])
  light.addColorStop(0.57, palette[1] + 'b0')
  light.addColorStop(1, palette[0] + '00')
  a.fillStyle = light
  a.fillRect(0, 0, W, H)
  let local = 9271
  const rng = () => {
    local = (Math.imul(local, 1664525) + 1013904223) >>> 0
    return local / 4294967296
  }
  for (let layer = 0; layer < 3; layer++) {
    const base = 0.53 + layer * 0.095,
      amp = 0.066 - layer * 0.009
    const ridge = (x: number) =>
      H *
      (base +
        Math.sin(x * 0.0041 + 1.1 * layer) * amp +
        Math.sin(x * 0.0087 + layer * 2.3) * 0.026 +
        Math.sin(x * 0.018 + layer) * 0.011)
    a.fillStyle = palette[3 + layer]
    a.globalAlpha = weather === 'sun' ? 0.48 : 0.37
    a.beginPath()
    a.moveTo(0, H)
    for (let x = 0; x <= W; x += 4) a.lineTo(x, ridge(x) + rng() * 2.4)
    a.lineTo(W, H)
    a.fill()
    for (let j = 0; j < 169; j++) {
      const x = rng() * W,
        w = 3 + rng() * 11,
        h = 3 + rng() * rng() * 60,
        y = ridge(x)
      a.fillStyle = palette[3 + layer]
      a.fillRect(x, y - h, w, h + 2)
      if (j % 3 === 0) {
        a.fillRect(x + w * 0.21, y - h - 4, w * 0.46, 5)
        a.fillStyle = weather === 'sun' ? '#bba88e' : '#b29b83'
        a.globalAlpha = 0.16
        for (let k = 0; k < 4; k++)
          if (rng() > 0.48) a.fillRect(x + w * 0.31, y - h + 5 + k * 4, 1.2, 1.4)
        a.globalAlpha = 0.36
      }
    }
  }
  a.globalAlpha = 1
  const bottom = a.createLinearGradient(0, H * 0.56, 0, H)
  bottom.addColorStop(0, palette[6] + '00')
  bottom.addColorStop(0.85, palette[6])
  a.fillStyle = bottom
  a.fillRect(0, 0, W, H)
  // Low contrast paper tooth retains the feel of a photographic archive plate.
  for (let j = 0; j < 64000; j++) {
    a.fillStyle = rng() > 0.5 ? '#dfd2c006' : '#0b0b150d'
    a.fillRect(rng() * W, rng() * H, 1, 1)
  }
  const tx = new T.CanvasTexture(c)
  tx.colorSpace = T.SRGBColorSpace
  return tx
}
export function contactShadow(p: T.Scene) {
  const c = canvas(256, 256),
    a = c.getContext('2d')!,
    g = a.createRadialGradient(128, 128, 8, 128, 128, 119)
  g.addColorStop(0, 'rgba(9,7,14,.90)')
  g.addColorStop(0.5, 'rgba(9,7,14,.72)')
  g.addColorStop(1, 'rgba(10,8,17,0)')
  a.fillStyle = g
  a.fillRect(0, 0, 256, 256)
  const m = new T.Mesh(
    new T.PlaneGeometry(54, 35),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.set(0, -6.53, 0.2)
  p.add(m)
}
export function precipitation(scene: T.Scene) {
  const n = 490,
    g = new T.InstancedBufferGeometry(),
    dir = new T.PlaneGeometry(1, 1)
  g.index = dir.index
  g.setAttribute('position', dir.attributes.position)
  g.setAttribute('uv', dir.attributes.uv)
  const s = []
  for (let i = 0; i < n; i++) s.push(between(-17.8, 17.8), rand() * 21, between(-7.8, 8.4), rand())
  g.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(s), 4))
  g.instanceCount = n
  const u = { time: { value: 0 }, snow: { value: 0 } }
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
 attribute vec4 seed;varying vec2 vuv;varying float op;uniform float time,snow;
 void main(){vuv=uv;float y=mod(seed.y-time*mix(7.9,1.02,snow)*(1.+.41*seed.w),21.);vec3 p=vec3(seed.x,y+.1,seed.z);p.x+=mix(y*.046,sin(time*.48+seed.x+y*.28)*.47,snow);p.z+=snow*sin(seed.y+time*.56)*.26;vec4 mv=modelViewMatrix*vec4(p,1.);float w=mix(.013,.039+seed.w*.045,snow);mv.xy+=vec2(position.x*w+position.y*.036*(1.-snow),position.y*mix(.33+seed.w*.19,w,snow));op=(.24+.46*seed.w)*smoothstep(0.,2.,y)*(1.-smoothstep(17.,21.,y));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float snow;varying vec2 vuv;varying float op;void main(){float a=mix(sin(vuv.y*3.14159)*.24,(1.-smoothstep(.14,.52,length(vuv-.5)))*.85,snow);gl_FragColor=vec4(mix(vec3(.59,.65,.76),vec3(.83,.88,.92),snow),op*a);}`,
  })
  const q = new T.Mesh(g, m)
  q.frustumCulled = false
  q.renderOrder = 4
  scene.add(q)
  return (t: number, w: Weather) => {
    q.visible = w !== 'sun'
    u.time.value = t
    u.snow.value = w === 'snow' ? 1 : 0
  }
}
export function vapor(scene: T.Scene) {
  const n = steamSources.length * 7,
    positions = new Float32Array(n * 3),
    geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.BufferAttribute(positions, 3))
  const alpha = new Float32Array(n)
  geom.setAttribute('alpha', new T.BufferAttribute(alpha, 1))
  const mat = new T.ShaderMaterial({
    uniforms: { px: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader:
      'attribute float alpha;varying float a;uniform float px;void main(){a=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=px*(2.+7.*(1.-alpha));}',
    fragmentShader:
      'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.87,.77,.66,(1.-smoothstep(.0,.50,d))*a*.23);}',
  })
  const pts = new T.Points(geom, mat)
  pts.frustumCulled = false
  scene.add(pts)
  const v = V(0, 0, 0)
  return (t: number, px: number) => {
    mat.uniforms.px.value = px
    let k = 0
    for (const s of steamSources) {
      s.p.updateWorldMatrix(true, false)
      for (let j = 0; j < 7; j++) {
        const f = (t * 0.27 + j / 7) % 1
        v.set(
          s.x + Math.sin(f * 5 + j * 0.48) * 0.083 * f,
          s.y + f * 1.01,
          s.z + Math.cos(f * 3 + j) * 0.044,
        ).applyMatrix4(s.p.matrixWorld)
        v.toArray(positions, k * 3)
        alpha[k++] = 1 - f
      }
    }
    geom.attributes.position.needsUpdate = true
    geom.attributes.alpha.needsUpdate = true
  }
}
