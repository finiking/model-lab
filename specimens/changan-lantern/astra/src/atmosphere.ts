import * as T from 'three'
import { rng, TAU, V, canvasTex, customGeo } from './craft'
export type Climate = 'lantern' | 'day' | 'snow'
export function backdrop(canvas: HTMLCanvasElement, weather: Climate) {
  const D = Math.min(1.5, devicePixelRatio),
    W = (canvas.width = Math.round(innerWidth * D)),
    H = (canvas.height = Math.round(innerHeight * D)),
    c = canvas.getContext('2d')!
  const night = weather === 'lantern',
    day = weather === 'day',
    random = rng(82791)
  const palette = night
    ? ['#121b2b', '#282c42', '#58596e', '#ae7c79', '#615061', '#2c2b38', '#171b25']
    : day
      ? ['#728caa', '#9fbbcd', '#d5c6ae', '#e7bc91', '#a98978', '#62717d', '#263342']
      : ['#313e52', '#526175', '#8791a0', '#a4a1a8', '#767787', '#454958', '#242c38']
  const sky = c.createLinearGradient(0, 0, 0, H)
  ;[0, 0.22, 0.44, 0.57, 0.66, 0.78, 1].forEach((k, i) => sky.addColorStop(k, palette[i]))
  c.fillStyle = sky
  c.fillRect(0, 0, W, H)
  if (night)
    for (let i = 0; i < 310; i++) {
      const x = random() * W,
        y = random() * H * 0.55,
        rr = random() * 0.9 * D
      c.fillStyle = 'rgba(241,216,187,' + (random() * 0.42 + 0.13) + ')'
      c.beginPath()
      c.arc(x, y, rr, 0, TAU)
      c.fill()
    }
  const mx = W * 0.697,
    my = H * 0.215,
    mr = Math.max(H * 0.022, 13 * D)
  const halo = c.createRadialGradient(mx, my, 0, mx, my, mr * 7)
  halo.addColorStop(0, day ? 'rgba(255,223,157,.33)' : 'rgba(255,220,176,.17)')
  halo.addColorStop(1, 'rgba(248,202,169,0)')
  c.fillStyle = halo
  c.fillRect(mx - mr * 7, my - mr * 7, mr * 14, mr * 14)
  c.fillStyle = day ? '#ffdfa5' : night ? '#d8c4a6' : '#c5c6c8'
  c.beginPath()
  c.arc(mx, my, mr, 0, TAU)
  c.fill()
  c.save()
  c.beginPath()
  c.arc(mx, my, mr, 0, TAU)
  c.clip()
  for (let i = 0; i < 70; i++) {
    c.fillStyle = 'rgba(125,118,119,.061)'
    c.beginPath()
    c.arc(mx + (random() * 2 - 1) * mr, my + (random() * 2 - 1) * mr, mr * random() * 0.25, 0, TAU)
    c.fill()
  }
  c.restore()
  // Domain-warped, layered clouds. The low-resolution pigment field stays soft at display scale.
  const clouds = document.createElement('canvas')
  clouds.width = 740
  clouds.height = 260
  const cloudCtx = clouds.getContext('2d')!,
    pixels = cloudCtx.createImageData(clouds.width, clouds.height),
    field = new Float32Array(256 * 256)
  for (let j = 0; j < field.length; j++) field[j] = random()
  function smoothNoise(x: number, y: number) {
    const xx = Math.floor(x),
      yy = Math.floor(y),
      dx = x - xx,
      dy = y - yy,
      a = dx * dx * (3 - 2 * dx),
      b = dy * dy * (3 - 2 * dy)
    const get = (u: number, v: number) => field[((v & 255) << 8) + (u & 255)]
    return (
      (get(xx, yy) * (1 - a) + get(xx + 1, yy) * a) * (1 - b) +
      (get(xx, yy + 1) * (1 - a) + get(xx + 1, yy + 1) * a) * b
    )
  }
  function turbulence(x: number, y: number) {
    return (
      smoothNoise(x, y) * 0.49 +
      smoothNoise(x * 2.07, y * 2.07) * 0.27 +
      smoothNoise(x * 4.13, y * 4.13) * 0.15 +
      smoothNoise(x * 8.41, y * 8.41) * 0.09
    )
  }
  for (let y = 0; y < 260; y++) {
    const v = y / 260
    for (let x = 0; x < 740; x++) {
      const u = x / 740,
        warp = smoothNoise(u * 3, v * 5),
        f = turbulence(u * 5.4 + warp * 2.7, v * 16 + 2 * warp + u * 1.5)
      const density = Math.max(0, (f - 0.405) * 3.6) * (0.32 + 0.65 * v),
        i = (y * 740 + x) * 4,
        haze = Math.max(0, (f - 0.46) * 2.7)
      pixels.data[i] = day ? 238 : 111 + 83 * haze
      pixels.data[i + 1] = day ? 222 : 107 + 52 * haze
      pixels.data[i + 2] = day ? 201 : 135 + 30 * haze
      pixels.data[i + 3] = Math.min(113, density * 48)
    }
  }
  cloudCtx.putImageData(pixels, 0, 0)
  c.drawImage(clouds, 0, 0, W, H * 0.65)
  function noise(k: number, seed: number) {
    const n = Math.sin(k * 127.1 + seed * 283.19) * 43758.5453
    return n - Math.floor(n)
  }
  function hills(x: number, f: number, s: number) {
    const k = Math.floor(x * f),
      u = x * f - k,
      w = u * u * (3 - 2 * u)
    return (1 - w) * noise(k, s) + w * noise(k + 1, s)
  }
  const mountain = night
    ? ['#766373', '#6d5d70', '#5c5266', '#4d475b', '#393a4b']
    : day
      ? ['#b4a69d', '#a7a1a1', '#8c949c', '#798895', '#6a7983']
      : ['#a1a2ac', '#969ca7', '#7f8a99', '#71808f', '#5e6d7e']
  for (let j = 0; j < 5; j++) {
    c.beginPath()
    c.moveTo(0, H)
    for (let k = -1; k <= 1000; k++) {
      const u = k / 999
      const v =
        hills(u, 6 + j * 0.76, 17 + j) * 0.63 +
        hills(u, 32, 36 + j) * 0.22 +
        hills(u, 108, 42 + j) * 0.1 +
        hills(u, 489, 99 + j) * 0.05
      c.lineTo(u * W, (0.575 + j * 0.028 - v * (0.134 - j * 0.014)) * H)
    }
    c.lineTo(W, H)
    c.closePath()
    const g = c.createLinearGradient(0, (0.44 + j * 0.026) * H, 0, (0.61 + j * 0.028) * H)
    g.addColorStop(0, mountain[j])
    g.addColorStop(1, palette[j < 3 ? 3 : 4])
    c.fillStyle = g
    c.fill()
  }
  // Wooded ridgelines break into individual cypresses where the city meets the foothills.
  for (let k = 0; k < 1250; k++) {
    const x = random() * W,
      u = x / W,
      y = (0.681 - 0.039 * hills(u, 15, 84) - 0.01 * hills(u, 67, 51)) * H,
      sz = (1 + random() * 3.4) * D
    c.fillStyle = night ? '#494450' : day ? '#79818a' : '#6f7a87'
    c.beginPath()
    c.moveTo(x, y - sz)
    c.lineTo(x + sz * 0.42, y + 1)
    c.lineTo(x - sz * 0.42, y + 1)
    c.fill()
  }
  const horizon = 0.681 * H
  // Distant Chang'an, with a receding city wall, gate towers and pinprick window light.
  for (let j = 0; j < 2; j++) {
    const y = horizon + (j - 0.5) * 0.018 * H,
      step = W / (j ? 100 : 150)
    for (let i = -1; i < 158; i++) {
      const x = i * step + random() * step,
        w = step * (0.7 + random() * 0.9),
        h = H * (0.002 + random() * 0.007)
      c.fillStyle = j ? (night ? '#383544' : '#5f6871') : night ? '#514653' : '#89868a'
      c.fillRect(x - w * 0.4, y - h, w * 0.8, h + 0.012 * H)
      c.beginPath()
      c.moveTo(x - w * 0.62, y - h * 1.03)
      c.quadraticCurveTo(x - w * 0.2, y - h * 0.95, x - w * 0.06, y - h * 1.88)
      c.lineTo(x + w * 0.07, y - h * 1.88)
      c.quadraticCurveTo(x + w * 0.28, y - h, x + w * 0.62, y - h * 1.12)
      c.closePath()
      c.fill()
      if (!day && random() > 0.45) {
        c.fillStyle = '#be946f'
        c.fillRect(x, y - h * 0.78, 1.5 * D, 1.1 * D)
      }
    }
  }
  const bottom = c.createLinearGradient(0, horizon, 0, H)
  bottom.addColorStop(0, night ? '#443b4a' : palette[4])
  bottom.addColorStop(0.31, night ? '#282530' : palette[5])
  bottom.addColorStop(1, palette[6])
  c.fillStyle = bottom
  c.fillRect(0, horizon + 0.013 * H, W, H)
  for (let i = 0; i < 1600; i++) {
    const y = horizon + 0.014 * H + random() * H * 0.15,
      x = random() * W
    c.fillStyle = night ? 'rgba(192,147,132,.052)' : 'rgba(226,211,198,.085)'
    c.fillRect(x, y, random() * W * 0.035, 0.6 * D)
  }
  const vignette = c.createRadialGradient(0.52 * W, 0.51 * H, 0.15 * H, 0.49 * W, 0.51 * H, W * 0.7)
  vignette.addColorStop(0, 'rgba(10,13,24,0)')
  vignette.addColorStop(0.67, 'rgba(12,14,26,.14)')
  vignette.addColorStop(1, 'rgba(10,12,22,.62)')
  c.fillStyle = vignette
  c.fillRect(0, 0, W, H)
}
function lanternGeometry() {
  const pos: number[] = [],
    idx: number[] = [],
    uv: number[] = [],
    color: number[] = []
  const profile = [
    [-0.56, 0.26, '#ffdf93'],
    [-0.49, 0.35, '#ffdb86'],
    [-0.16, 0.49, '#ffb557'],
    [0.27, 0.52, '#f28a43'],
    [0.48, 0.44, '#db743b'],
    [0.51, 0.41, '#e28c45'],
  ] as const
  for (let side = 0; side < 6; side++) {
    const a = (side / 6) * TAU + 0.16,
      b = a + TAU / 6
    for (let k = 0; k < profile.length; k++)
      for (let n = 0; n < 2; n++) {
        const [y, r, col] = profile[k],
          ang = n ? b : a
        pos.push(Math.cos(ang) * r, y, Math.sin(ang) * r)
        uv.push(n, (y + 0.56) / 1.07)
        const cc = new T.Color(col).multiplyScalar(0.8 + 0.2 * Math.sin(a + 1.3))
        color.push(...cc.toArray())
        if (n && k) {
          const top = pos.length / 3 - 1
          idx.push(top - 3, top - 1, top, top - 3, top, top - 2)
        }
      }
  }
  for (const [y, r, col] of [
    [-0.555, 0.262, '#ffca6a'],
    [0.512, 0.412, '#e69857'],
  ] as const) {
    const start = pos.length / 3
    pos.push(0, y, 0)
    uv.push(0.5, 0.5)
    color.push(...new T.Color(col).toArray())
    for (let j = 0; j <= 6; j++) {
      const a = (j * TAU) / 6 + 0.16
      pos.push(r * Math.cos(a), y, r * Math.sin(a))
      uv.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a))
      color.push(...new T.Color(col).toArray())
      if (j) idx.push(start, start + j, start + j + 1)
    }
  }
  // The burner, dark bamboo mouth and pointed flame hang below the paper envelope.
  const underside = [
    [-0.56, 0.268, '#ac6733'],
    [-0.592, 0.255, '#c38f53'],
    [-0.598, 0.2, '#794523'],
    [-0.6, 0.1, '#ffd06a'],
    [-0.637, 0.055, '#ffe3a0'],
    [-0.678, 0.012, '#f9a752'],
  ] as const
  const offset = pos.length / 3
  for (let k = 0; k < underside.length; k++)
    for (let j = 0; j <= 6; j++) {
      const [y, r, c] = underside[k],
        a = (j * TAU) / 6 + 0.16
      pos.push(r * Math.cos(a), y, r * Math.sin(a))
      uv.push(j / 6, 0.5)
      color.push(...new T.Color(c).toArray())
      if (k && j) {
        const n = offset + k * 7 + j
        idx.push(n - 8, n - 1, n, n - 8, n, n - 7)
      }
    }
  return customGeo(pos, idx, uv, color)
}
export function air(scene: T.Scene) {
  const random = rng(9137),
    base = 172,
    capacity = 220,
    paper = canvasTex(128, 128, (c) => {
      c.fillStyle = '#fff6e8'
      c.fillRect(0, 0, 128, 128)
      c.fillStyle = 'rgba(108,47,27,.25)'
      c.fillRect(0, 0, 2, 128)
      c.fillRect(126, 0, 2, 128)
      for (let j = 0; j < 1400; j++) {
        c.fillStyle = 'rgba(139,83,53,.06)'
        c.fillRect(random() * 128, random() * 128, 2, 1)
      }
      c.fillStyle = 'rgba(134,57,27,.17)'
      c.fillRect(0, 8, 128, 2)
      c.fillRect(0, 119, 128, 2)
    }),
    mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, map: paper })
  const lanterns = new T.InstancedMesh(lanternGeometry(), mat, capacity)
  lanterns.frustumCulled = false
  scene.add(lanterns)
  const halo = canvasTex(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,179,92,.48)')
    g.addColorStop(0.19, 'rgba(255,153,67,.20)')
    g.addColorStop(0.55, 'rgba(255,127,57,.07)')
    g.addColorStop(1, 'rgba(255,120,50,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const radiance = new T.ShaderMaterial({
    uniforms: { map: { value: halo }, threshold: { value: 0.93 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;void main(){v=uv;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;}`,
    fragmentShader: `uniform sampler2D map;uniform float threshold;varying vec2 v;void main(){vec4 g=texture2D(map,v);float emission=.99;gl_FragColor=vec4(g.rgb,g.a*smoothstep(threshold,1.,emission)*.57);}`,
  })
  const halos = new T.InstancedMesh(new T.PlaneGeometry(1, 1), radiance, capacity)
  halos.frustumCulled = false
  scene.add(halos)
  // Two loose processions recede from the market into the sky. A sparse nearer layer
  // preserves the folded paper silhouette against the more distant points of light.
  const seeds = Array.from({ length: capacity }, (_, i) => {
    const near = i < 16,
      u = random(),
      s = random(),
      side = i % 2 ? 1 : -1
    let lateral = side * (7 + u * 24) + (random() - 0.5) * 15
    const depth = near ? -5 - random() * 11 : -10 - random() * 27
    const height = near ? 4 + random() * 17 : 1.1 + (u * 0.54 + random() * 0.46) * 16
    if (i % 7 === 0) lateral = (random() - 0.5) * 62
    if (near && lateral < -16 && height > 9) lateral = -15.5 + random() * 8
    if (near && lateral > 20 && height > 13) lateral = 12 + random() * 6
    return {
      x: i < base ? lateral * 0.91 + depth * 0.414 : (random() - 0.5) * 28,
      z: i < base ? -lateral * 0.414 + depth * 0.91 : -2 + random() * 4,
      y: i < base ? height : 1.2 + random() * 4,
      near,
      depth,
      size: i < base ? (near ? 0.48 + s ** 1.2 * 0.77 : 0.075 + s ** 2 * 0.33) : 0.17 + s * 0.29,
      phase: random() * TAU,
      speed: 0.08 + random() * 0.17,
    }
  })
  const flakes = new Float32Array(1150 * 3)
  const snowSeed = Array.from({ length: 1150 }, () => [
    random() * 60 - 30,
    random() * 35 - 8,
    random() * 42 - 23,
    random(),
  ])
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.BufferAttribute(flakes, 3))
  const snow = new T.Points(
    geom,
    new T.PointsMaterial({
      color: '#d7e2e9',
      size: 0.066,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    }),
  )
  scene.add(snow)
  snow.frustumCulled = false
  const o = new T.Object3D(),
    col = new T.Color()
  return (time: number, climate: Climate, fest: boolean, age: number, camera: T.Camera) => {
    const count = base + (fest ? capacity - base : 0)
    lanterns.count = halos.count = count
    for (let i = 0; i < count; i++) {
      const s = seeds[i],
        t = i < base ? time : age,
        xx = s.x + 0.68 * Math.sin(t * 0.11 + s.phase) + 0.32 * Math.sin(t * 0.064),
        yy = i < base ? ((s.y + t * s.speed) % 23) + s.depth * 0.18 : s.y + age * (0.65 + s.speed),
        zz = s.z + 0.39 * Math.sin(t * 0.13 + s.phase)
      o.position.set(xx, yy, zz)
      o.rotation.set(0.067 * Math.cos(t * 0.41 + s.phase), s.phase, 0.09 * Math.sin(t * 0.37 + s.phase))
      o.scale.set(s.size * 0.84, s.size * 1.19, s.size * 0.84)
      o.updateMatrix()
      lanterns.setMatrixAt(i, o.matrix)
      col.setRGB(1.02, 0.93, 0.86).multiplyScalar(0.88 + 0.11 * Math.sin(s.phase + t * 2.6))
      lanterns.setColorAt(i, col)
      o.position.y -= s.size * 0.16
      o.quaternion.copy(camera.quaternion)
      o.scale.setScalar(s.size * 3.45)
      o.updateMatrix()
      halos.setMatrixAt(i, o.matrix)
    }
    lanterns.instanceMatrix.needsUpdate = true
    if (lanterns.instanceColor) lanterns.instanceColor.needsUpdate = true
    halos.instanceMatrix.needsUpdate = true
    halos.visible = climate !== 'day'
    snow.visible = climate === 'snow'
    if (snow.visible) {
      snowSeed.forEach(([x, y, z, s], i) => {
        flakes[i * 3] = x + Math.sin(time * 0.28 + s * 20 + y) * 0.67
        flakes[i * 3 + 1] = 27 - ((y + 8 + time * (0.63 + s * 0.53)) % 35)
        flakes[i * 3 + 2] = z + 0.25 * Math.sin(time * 0.26 + s * 12)
      })
      geom.attributes.position.needsUpdate = true
    }
    return count
  }
}
