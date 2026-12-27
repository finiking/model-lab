import * as T from 'three'
import { random, TAU, texture, mat, Workshop, Pt } from './craft'
export type Weather = 'rain' | 'morning' | 'snow'
const palettes = {
  rain: {
    sky: ['#253c46', '#526e79', '#99ada9', '#4b6465', '#273d39'],
    peaks: ['#8a9d9c', '#748c91', '#607d82', '#496b70'],
    ink: '#426258',
    sun: '#e6d7af',
  },
  morning: {
    sky: ['#73827a', '#c7c7ad', '#e1d8b9', '#96a28b', '#566b56'],
    peaks: ['#c0c4a7', '#aeb69b', '#96a68d', '#7d9483'],
    ink: '#6c8069',
    sun: '#f9dc90',
  },
  snow: {
    sky: ['#34445a', '#8598a6', '#b7c5c7', '#829396', '#374c55'],
    peaks: ['#a4b2b1', '#929fa2', '#819398', '#6b8588'],
    ink: '#657d7d',
    sun: '#e8d2ba',
  },
}
export function backdrop(
  canvas: HTMLCanvasElement,
  W: number,
  H: number,
  weather: Weather,
  cad: boolean,
) {
  const S = Math.min(devicePixelRatio, 1.65)
  canvas.width = W * S
  canvas.height = H * S
  const c = canvas.getContext('2d')!
  c.scale(S, S)
  const p = palettes[weather],
    rand = random(723047),
    sky = c.createLinearGradient(0, 0, 0, H)
  ;[0, 0.28, 0.48, 0.67, 1].forEach((v, i) => sky.addColorStop(v, p.sky[i]))
  c.fillStyle = sky
  c.fillRect(0, 0, W, H)
  const glow = c.createRadialGradient(
    W * 0.68,
    H * 0.25,
    0,
    W * 0.68,
    H * 0.25,
    W * 0.55,
  )
  glow.addColorStop(0, p.sun + '4d')
  glow.addColorStop(0.66, p.sun + '05')
  glow.addColorStop(1, p.sun + '00')
  c.fillStyle = glow
  c.fillRect(0, 0, W, H)
  const smooth = (a: number) => {
    const i = Math.floor(a),
      t = a - i,
      f = t * t * (3 - 2 * t),
      h = (k: number) => {
        const n = Math.sin(k * 57.173 + 1.15) * 39145.8
        return n - Math.floor(n)
      }
    return h(i) * (1 - f) + h(i + 1) * f
  }
  for (let layer = 0; layer < 4; layer++) {
    const water = H * (0.437 + layer * 0.029),
      amp = H * (0.142 + layer * 0.005),
      seed = layer * 27.6
    const ridge = (x: number) => {
      const t = x / W
      const edge = layer > 1 ? 0.43 + 0.74 * Math.abs(2 * t - 1) : 1
      return (
        water -
        (0.12 +
          smooth(t * 7 + seed) * 0.22 +
          smooth(t * 12 + seed) * 0.44 +
          smooth(t * 26 + seed) * 0.14 +
          smooth(t * 76 + seed) * 0.055 +
          smooth(t * 207 + seed) * 0.021 +
          Math.sin(t * 10 + layer) * 0.07) *
          amp *
          edge -
        (1 - layer / 4) * H * 0.086
      )
    }
    c.beginPath()
    c.moveTo(-1, water + 1)
    for (let x = -1; x <= W + 2; x += 2) c.lineTo(x, ridge(x))
    c.lineTo(W + 2, water + 1)
    c.closePath()
    const g = c.createLinearGradient(0, water - H * 0.18, 0, water + 0.01)
    g.addColorStop(0, p.peaks[layer])
    g.addColorStop(0.75, p.peaks[layer] + '70')
    g.addColorStop(1, p.peaks[layer] + '00')
    c.fillStyle = g
    c.fill()
    // Dry-brush contours and small pine silhouettes dissolve toward the waterline.
    c.save()
    c.clip()
    for (let j = 0; j < W * 0.82; j++) {
      const x = rand() * W,
        y = ridge(x) + rand() * H * 0.08
      const l = H * (0.009 + rand() * 0.035)
      c.beginPath()
      c.moveTo(x, y)
      c.bezierCurveTo(
        x + l * 0.14,
        y + l * 0.27,
        x - l * 0.48,
        y + l * 0.8,
        x - l * 0.79,
        y + l,
      )
      c.lineWidth = 0.24 + rand() * 0.42
      c.strokeStyle = p.ink + (layer % 2 ? '17' : '12')
      c.stroke()
    }
    c.restore()
    for (let j = 0; j < W * 0.14; j++) {
      const x = rand() * W,
        y = ridge(x) + 0.1,
        ht = rand() * H * 0.0065
      if (layer < 2 || rand() > 0.67) continue
      c.fillStyle = p.peaks[layer]
      c.beginPath()
      c.moveTo(x - ht * 0.28, y + 0.5)
      c.lineTo(x, y - ht)
      c.lineTo(x + ht * 0.3, y + 0.45)
      c.fill()
    }
    if (layer === 2) {
      const x = W * 0.818,
        y = ridge((x / W) * W),
        s = H * 0.00082
      c.fillStyle = p.peaks[2]
      c.save()
      c.translate(x, y + 2)
      c.scale(s, s)
      c.fillRect(-4, -42, 8, 45)
      for (let j = 0; j < 6; j++) {
        const a = 11 - j * 1.35,
          b = -j * 6.3
        c.beginPath()
        c.moveTo(-a, b)
        c.quadraticCurveTo(-a * 0.34, b - 1, 0, b - 5)
        c.quadraticCurveTo(a * 0.45, b - 1, a, b - 1)
        c.lineTo(a * 0.6, b + 2)
        c.lineTo(-a * 0.6, b + 2)
        c.fill()
      }
      c.fillRect(-0.8, -48, 1.6, 12)
      c.restore()
    }
  }
  // Distant causeway, sailing craft and parallel washes on the lake.
  for (let i = 0; i < 540; i++) {
    const x = rand() * W,
      y = (0.48 + rand() * 0.22) * H
    c.strokeStyle = i % 3 ? '#dbe4ca17' : '#405f5415'
    c.lineWidth = rand() * 0.8 + 0.25
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + rand() * W * 0.072, y + 0.3)
    c.stroke()
  }
  for (const [f, h, s] of [
    [0.1, 0.515, 0.55],
    [0.875, 0.52, 0.72],
    [0.932, 0.49, 0.36],
  ]) {
    c.save()
    c.translate(f * W, h * H)
    c.scale(s, s)
    c.fillStyle = p.ink + 'ab'
    c.beginPath()
    c.moveTo(-16, 0)
    c.quadraticCurveTo(0, 3, 16, -0.5)
    c.lineTo(11, 3)
    c.lineTo(-11, 3)
    c.fill()
    c.beginPath()
    c.moveTo(-1, -1)
    c.lineTo(-1, -20)
    c.quadraticCurveTo(5, -14, 9, -4)
    c.closePath()
    c.fill()
    c.restore()
  }
  c.strokeStyle = p.ink + 'a8'
  c.lineWidth = 1.05
  for (let k = 0; k < 6; k++) {
    const x = W * (0.66 + rand() * 0.055),
      y = H * (0.216 + rand() * 0.048),
      s = 1 + rand() * 1.2
    c.beginPath()
    c.moveTo(x - 3 * s, y - s)
    c.quadraticCurveTo(x - s, y - s * 1.8, x, y + 0.4 * s)
    c.quadraticCurveTo(x + 1.7 * s, y - 1.9 * s, x + 3.5 * s, y - 1.3 * s)
    c.stroke()
  }
  const vign = c.createRadialGradient(
    W * 0.49,
    H * 0.48,
    W * 0.2,
    W * 0.49,
    H * 0.48,
    W * 0.64,
  )
  vign.addColorStop(0, '#102a2400')
  vign.addColorStop(1, '#102a244d')
  c.fillStyle = vign
  c.fillRect(0, 0, W, H)
  if (cad) {
    c.fillStyle = '#172d2be8'
    c.fillRect(0, 0, W, H)
    c.strokeStyle = '#b9c5a40c'
    c.lineWidth = 0.8
    for (let x = (W / 2) % 26; x < W; x += 26) {
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x, H)
      c.stroke()
    }
    for (let y = 0; y < H; y += 26) {
      c.beginPath()
      c.moveTo(0, y)
      c.lineTo(W, y)
      c.stroke()
    }
  }
  // Fine paper fibres remain in display space, like the silk ground of a scroll.
  const grain = document.createElement('canvas')
  grain.width = 128
  grain.height = 128
  const gc = grain.getContext('2d')!,
    im = gc.createImageData(128, 128)
  for (let i = 0; i < im.data.length; i += 4) {
    const tone = rand() < 0.5 ? 35 : 244
    im.data[i] = tone
    im.data[i + 1] = tone
    im.data[i + 2] = tone - 9
    im.data[i + 3] = Math.floor(rand() * 10)
  }
  gc.putImageData(im, 0, 0)
  c.fillStyle = c.createPattern(grain, 'repeat')!
  c.fillRect(0, 0, W, H)
}

export function makeWater() {
  const reflection = new T.WebGLRenderTarget(560, 300, {
    type: T.UnsignedByteType,
    depthBuffer: true,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  })
  const matrix = new T.Matrix4()
  const uniforms = {
    clock: { value: 0 },
    lamp: { value: new T.Vector2() },
    lamplight: { value: 1 },
    rain: { value: 1 },
    wake: { value: new T.Vector2() },
    heading: { value: 0 },
    wakePower: { value: 0.25 },
    mirror: { value: reflection.texture },
    mirrorMatrix: { value: matrix },
    shallow: { value: new T.Color('#76978a') },
    deep: { value: new T.Color('#395f5f') },
  }
  const m = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
 varying vec3 wp; varying vec4 reflected; uniform mat4 mirrorMatrix;
 void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;reflected=mirrorMatrix*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
 precision highp float;
 varying vec3 wp; varying vec4 reflected; uniform float clock,rain,wakePower,heading;uniform vec2 wake,lamp;uniform float lamplight;uniform vec3 shallow,deep;uniform sampler2D mirror;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453);}
 float ripple(vec2 p){vec2 id=floor(p);vec2 f=fract(p)-vec2(.23+.52*hash(id),.22+.55*hash(id+3.));float life=fract(clock*.47+hash(id+5.));float d=length(f)-life*.55;return (1.-smoothstep(.0,.048,abs(d)))*(1.-life)*smoothstep(.0,.14,life);}
 void main(){vec2 p=wp.xz;float t=clock;
 float a=sin(p.y*7.+p.x*.63+t*1.3)+.45*sin(p.x*4.2-p.y*5.7+t*1.1);float b=sin(p.y*13.+sin(p.x*2.2+t*.7)+t*1.4);
 vec2 nd=vec2(a*.0024,b*.0034);float r=ripple(p*1.27)*rain;nd+=r*.0016;
 vec2 uv=reflected.xy/max(reflected.w,1e-5);vec3 refl=texture2D(mirror,clamp(uv+nd,vec2(.001),vec2(.999))).rgb;
 float wash=.30+.22*sin(p.x*.36+p.y*.17)+.10*sin(p.y*1.5+sin(p.x*.73));vec3 water=mix(deep,shallow,clamp(wash,0.,1.));
 float fres=1.-clamp(dot(normalize(cameraPosition-wp),vec3(0,1,0)),0.,1.);
 water=mix(water,refl,.28+fres*.18);water+=(.011*a+.009*b+r*.062)*vec3(.64,.87,.79);
 vec2 delta=p-wake;vec2 d=vec2(delta.x*cos(heading)-delta.y*sin(heading),delta.x*sin(heading)+delta.y*cos(heading));float behind=-d.y;
 float v=abs(abs(d.x)-(.60+max(0.,behind)*.29));float track=(1.-smoothstep(.02,.185,v))*(1.-smoothstep(1.,7.3,behind))*smoothstep(-.6,1.1,behind);
 water+=vec3(.10,.15,.13)*track*(.64+.36*sin(behind*9.-t*3.))*wakePower;
 float bridgeShade=(1.-smoothstep(.85,3.9,abs(p.y+.25)))*(1.-smoothstep(8.6,10.4,abs(p.x)));
 water*=1.-bridgeShade*.19;
 vec2 lp=p-lamp;float streak=exp(-abs(lp.x+.12*sin(p.y*11.+t)) * 6.6-abs(lp.y-.7)*1.35);
 vec2 tea=p-vec2(-9.9,-.6);float window=exp(-abs(tea.x)*1.7-abs(tea.y-.65)*.83);
 float fragments=smoothstep(-.5,.68,sin(p.y*23.+sin(p.x*8.+t)+t*1.8));water+=vec3(.32,.136,.027)*(streak+window)*fragments*lamplight;
 float glint=smoothstep(1.23,1.42,a)*smoothstep(.68,.97,b);water+=vec3(.065,.079,.058)*glint;
 gl_FragColor=vec4(max(water,vec3(.005)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  })
  const g = new T.PlaneGeometry(20.82, 17.42)
  g.rotateX(-Math.PI / 2)
  const water = new T.Mesh(g, m)
  water.position.y = 0.025
  const extensionMat = new T.ShaderMaterial({
    uniforms,
    vertexShader: m.vertexShader,
    fragmentShader: m.fragmentShader,
    transparent: true,
    depthWrite: false,
  })
  extensionMat.fragmentShader = extensionMat.fragmentShader.replace(
    'gl_FragColor=vec4(max(water,vec3(.005)),1.);',
    'gl_FragColor=vec4(max(water,vec3(.005)),(1.-smoothstep(13.,54.,-p.y))*(1.-smoothstep(10.,29.,abs(p.x))));',
  )
  const extGeo = new T.PlaneGeometry(62, 53)
  extGeo.rotateX(-Math.PI / 2)
  const extension = new T.Mesh(extGeo, extensionMat)
  extension.position.set(0, 0.023, -35.205)
  extension.visible = false
  const edge = new Workshop()
  edge.box([0, -1.32, 0.0], [20.8, 2.64, 17.4], mat.waterEdge)
  const front = texture(1024, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#72968b')
    g.addColorStop(0.13, '#63877e')
    g.addColorStop(0.58, '#45685f')
    g.addColorStop(1, '#384f44')
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 128)
    const r = random(230)
    for (let i = 0; i < 100; i++) {
      const x = r() < 0.56 ? r() * 185 : 1024 - r() * 160,
        h = 9 + r() * 25
      c.beginPath()
      c.moveTo(x, 129)
      c.quadraticCurveTo(x - 4, 124 - h * 0.3, x + 5, 128 - h)
      c.strokeStyle = '#294b3f43'
      c.lineWidth = 0.55 + r() * 0.6
      c.stroke()
    }
    for (let i = 0; i < 580; i++) {
      const x = r() * 1024,
        y = 126 - r() ** 3 * 8
      c.beginPath()
      c.ellipse(x, y, 0.6 + r() * 3.4, 0.5 + r() * 1.2, r() * 0.3, 0, TAU)
      c.fillStyle = i % 2 ? '#7e8c6e44' : '#3a4c3b45'
      c.fill()
    }
    for (const [x, y, a] of [
      [313, 71, 1],
      [332, 65, 0.76],
      [626, 89, 0.82],
      [652, 87, 0.58],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(a, a)
      c.fillStyle = '#35564e63'
      c.beginPath()
      c.moveTo(-5, 0)
      c.lineTo(-8.7, -2.5)
      c.lineTo(-8.5, 2.1)
      c.closePath()
      c.fill()
      c.beginPath()
      c.ellipse(0, 0, 5.8, 1.55, -0.05, 0, TAU)
      c.fill()
      c.restore()
    }
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = i % 2 ? '#c3d3b415' : '#183d3921'
      c.fillRect(r() * 1024, r() * 128, r() * 13 + 0.5, 0.4 + r())
    }
  })
  const edgeMat = new T.MeshBasicMaterial({ map: front })
  edge.put(new T.PlaneGeometry(20.81, 2.65), edgeMat, [0, -1.32, 8.709])
  const lip = edge.finish()
  const virtualCam = new T.PerspectiveCamera(),
    dir = new T.Vector3(),
    up = new T.Vector3(),
    clip = new T.Plane(new T.Vector3(0, 1, 0), 0.14),
    tint = new T.Color()
  function reflect(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    weather: Weather,
  ) {
    virtualCam.copy(camera)
    virtualCam.position.y = 0.05 - camera.position.y
    camera.getWorldDirection(dir)
    dir.y *= -1
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    up.y *= -1
    virtualCam.up.copy(up)
    virtualCam.lookAt(dir.add(virtualCam.position))
    virtualCam.updateMatrixWorld()
    matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(virtualCam.projectionMatrix)
      .multiply(virtualCam.matrixWorldInverse)
    const showExtension = extension.visible
    extension.visible = false
    water.visible = false
    lip.visible = false
    renderer.getClearColor(tint)
    const alpha = renderer.getClearAlpha()
    renderer.setClearColor(
      weather === 'morning'
        ? '#adc0a5'
        : weather === 'snow'
          ? '#9aaea8'
          : '#839e91',
      1,
    )
    const shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.clippingPlanes = [clip]
    renderer.setRenderTarget(reflection)
    renderer.render(scene, virtualCam)
    renderer.setRenderTarget(null)
    renderer.clippingPlanes = []
    renderer.shadowMap.autoUpdate = shadows
    renderer.setClearColor(tint, alpha)
    water.visible = true
    lip.visible = true
    extension.visible = showExtension
  }
  return { water, lip, extension, uniforms, reflect }
}
export function weatherParticles() {
  const rng = random(7781),
    n = 450,
    seed = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    seed[i * 3] = (rng() - 0.5) * 37
    seed[i * 3 + 1] = rng() * 13
    seed[i * 3 + 2] = (rng() - 0.5) * 18
  }
  const attr = (len: number) =>
    new T.Float32BufferAttribute(new Float32Array(len), 3).setUsage(
      T.DynamicDrawUsage,
    )
  const rg = new T.BufferGeometry(),
    sg = new T.BufferGeometry(),
    ra = attr(n * 6),
    sa = attr(n * 3)
  rg.setAttribute('position', ra)
  sg.setAttribute('position', sa)
  const rain = new T.LineSegments(
      rg,
      new T.LineBasicMaterial({
        color: '#c9d9d4',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    ),
    snow = new T.Points(
      sg,
      new T.PointsMaterial({
        size: 0.074,
        color: '#f6f3df',
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        map: texture(24, 24, (c) => {
          const g = c.createRadialGradient(12, 12, 0, 12, 12, 12)
          g.addColorStop(0, '#fff')
          g.addColorStop(0.5, '#fffd')
          g.addColorStop(1, '#fff0')
          c.fillStyle = g
          c.fillRect(0, 0, 24, 24)
        }),
      }),
    )
  rain.frustumCulled = false
  snow.frustumCulled = false
  function update(time: number, weather: Weather, cad: boolean) {
    rain.visible = weather === 'rain' && !cad
    snow.visible = weather === 'snow' && !cad
    if (!rain.visible && !snow.visible) return
    for (let i = 0; i < n; i++) {
      const a = i * 3,
        y =
          (((seed[a + 1] - time * (rain.visible ? 6.1 : 0.92)) % 13) + 13) % 13,
        x =
          seed[a] +
          (rain.visible ? (y - 6) * 0.09 : Math.sin(i + time * 0.6) * 0.25),
        z = seed[a + 2]
      if (rain.visible) {
        ra.setXYZ(i * 2, x, y, z)
        ra.setXYZ(i * 2 + 1, x + 0.026, y + 0.28, z + 0.012)
      } else sa.setXYZ(i, x, y, z + Math.cos(i + time * 0.51) * 0.29)
    }
    ;(rain.visible ? ra : sa).needsUpdate = true
  }
  return { rain, snow, update }
}
