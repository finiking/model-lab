import { T, G, P, canvasTex, rand, pick, paint, group, moveable, mesh, rod, curved } from './model'

const breeze = { value: 0 }
export const branchSnow = { value: 0 }
function spray(flower: boolean) {
  const tex = canvasTex(96, 128, (c) => {
    c.clearRect(0, 0, 96, 128)
    if (flower) {
      for (let j = 0; j < 19; j++) {
        const a = rand(0, Math.PI * 2),
          r = rand(0, 36),
          x = 48 + Math.cos(a) * r,
          y = 65 + Math.sin(a) * r * 1.21,
          s = rand(4.8, 10.5)
        c.fillStyle = pick(['#f5c7bd', '#fbdfd7', '#e2a1a3', '#eeb2b0'])
        for (let k = 0; k < 5; k++) {
          const t = k * Math.PI * 0.4
          c.beginPath()
          c.ellipse(
            x + s * 0.6 * Math.cos(t),
            y + s * 0.6 * Math.sin(t),
            s * 0.57,
            s * 0.39,
            t,
            0,
            Math.PI * 2,
          )
          c.fill()
        }
        c.fillStyle = '#c9ae77'
        c.fillRect(x - 1.4, y - 1.4, 2.8, 2.8)
      }
    } else {
      c.lineWidth = 1.6
      c.strokeStyle = '#666c41'
      c.beginPath()
      c.moveTo(43, 0)
      c.quadraticCurveTo(55, 68, 42, 123)
      c.stroke()
      for (let j = 0; j < 17; j++) {
        const side = j % 2 ? 1 : -1,
          x = 45 + 4 * Math.sin(j * 0.19),
          y = j * 5.7,
          ww = side * rand(12, 32) * (1 - j * 0.028),
          h = rand(18, 32)
        c.fillStyle = pick(['#c3cc91', '#9db57c', '#bbcf93', '#87a077', '#b7c48c', '#a5b583'])
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(x + ww * 0.73, y + 3, x + ww, y + h)
        c.quadraticCurveTo(x + ww * 0.49, y + h * 0.64, x, y)
        c.fill()
      }
    }
  })
  const mat = new T.MeshLambertMaterial({
    map: tex,
    side: T.DoubleSide,
    alphaTest: 0.32,
    transparent: false,
    color: '#ffffff',
    emissive: flower ? '#714340' : '#475439',
    emissiveIntensity: flower ? 0.4 : 0.39,
  })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBreeze = breeze
    sh.uniforms.uSnow = branchSnow
    sh.fragmentShader = 'uniform float uSnow;\n' + sh.fragmentShader
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.70,.65),uSnow*.26);',
    )
    sh.vertexShader = 'uniform float uBreeze;\n' + sh.vertexShader
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n float phase=instanceMatrix[3].x*1.7+instanceMatrix[3].z;transformed.x+=.067*sin(uBreeze*1.12+phase)*(1.-uv.y); transformed.z+=.039*cos(uBreeze*.85+phase)*(1.-uv.y);',
    )
  }
  return mat
}
const leafy = spray(false),
  bloom = spray(true),
  bark = [paint('#544d3a'), paint('#625741'), paint('#6e664c')]
for (const mat of bark) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSnow = branchSnow
    s.vertexShader = 'varying float facingUp;\n' + s.vertexShader
    s.fragmentShader = 'uniform float uSnow;varying float facingUp;\n' + s.fragmentShader
    s.vertexShader = s.vertexShader.replace(
      '#include <defaultnormal_vertex>',
      '#include <defaultnormal_vertex>\n facingUp=inverseTransformDirection(normalize(transformedNormal),viewMatrix).y;',
    )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.62,.59),uSnow*smoothstep(.45,.91,facingUp));',
    )
  }
}
export function grove(p: G) {
  const matrices: T.Matrix4[][] = [[], []],
    colors: T.Color[][] = [[], []]
  const o = new T.Object3D()
  function cluster(x: number, y: number, z: number, w: number, h: number, a: number, flower: boolean) {
    const k = flower ? 1 : 0
    o.position.set(x, y, z)
    o.rotation.set(rand(-0.28, 0.28), a, rand(-0.2, 0.2))
    o.scale.set(w, h, 1)
    o.updateMatrix()
    matrices[k].push(o.matrix.clone())
    colors[k].push(new T.Color().setScalar(rand(0.7, 1.03)))
  }
  function tree(x: number, z: number, h: number, flower = false) {
    const y = 0.4,
      top: P = [x + rand(-0.16, 0.16), y + h * 0.61, z + rand(-0.15, 0.15)],
      mid: P = [x + rand(-0.23, 0.23), y + h * 0.3, z + rand(-0.14, 0.14)]
    const barkMat = pick(bark)
    rod(p, [x, y, z], mid, 0.21 * (h / 4), barkMat, 9, 0.14 * (h / 4))
    rod(p, mid, top, 0.15 * (h / 4), barkMat, 8, 0.084)
    for (let b = 0; b < 7; b++) {
      const a = b * 0.898 + rand(-0.3, 0.3),
        rr = rand(0.14, 0.32) * h
      const branch: P = [top[0] + Math.cos(a) * rr, y + h * rand(0.7, 0.91), top[2] + Math.sin(a) * rr],
        fork: P = [x + 0.51 * (branch[0] - x), y + h * rand(0.53, 0.69), z + 0.51 * (branch[2] - z)]
      curved(p, [b % 2 ? mid : top, fork, branch], 0.073, barkMat, 10)
      for (let j = 0; j < 4; j++) {
        const t = a + rand(-0.92, 0.92),
          r = h * rand(0.09, 0.26),
          end: P = [branch[0] + Math.cos(t) * r, branch[1] + rand(0.1, 0.65), branch[2] + Math.sin(t) * r]
        rod(p, branch, end, 0.045, barkMat, 5, 0.019)
        for (let k = 0; k < (flower ? 7 : 5); k++) {
          const d = t + rand(-1.4, 1.4),
            rad = rand(0.05, 0.57),
            xx = end[0] + rad * Math.cos(d),
            zz = end[2] + rad * Math.sin(d)
          if (flower) {
            const tip: P = [xx, end[1] + rand(-0.2, 0.49), zz]
            rod(p, end, tip, 0.022, barkMat, 4, 0.009)
            for (let u = 0; u < 2; u++)
              cluster(
                tip[0] + rand(-0.15, 0.15),
                tip[1] + rand(-0.15, 0.15),
                tip[2] + rand(-0.14, 0.14),
                rand(0.48, 0.78),
                rand(0.5, 0.84),
                rand(0, Math.PI),
                true,
              )
          } else {
            const len = h * rand(0.23, 0.53),
              segments = 3 + Math.floor(len / 0.6),
              tx = xx + rand(-0.22, 0.22),
              tz = zz + rand(-0.22, 0.22)
            curved(p, [end, [xx, end[1] - 0.1, zz], [tx, end[1] - len, tz]], 0.012, barkMat, 5)
            for (let u = 0; u < segments; u++) {
              const q = u / segments
              cluster(
                xx + (tx - xx) * q,
                end[1] - len * q,
                zz + (tz - zz) * q,
                rand(0.36, 0.64) * (1 - q * 0.32),
                (len / segments) * 1.64,
                rand(0, Math.PI),
                false,
              )
            }
          }
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const t = rand(0, 6.28)
      rod(
        p,
        [x, y + 0.37, z],
        [x + Math.cos(t) * 0.38, y + 0.018, z + Math.sin(t) * 0.35],
        0.071,
        barkMat,
        6,
        0.025,
      )
    }
  }
  for (const [x, z, h, f] of [
    [-15.75, 1.0, 3.9, 0],
    [-10.76, -0.2, 4.25, 1],
    [-4.88, 0.93, 3.68, 0],
    [0.01, -2.0, 4.38, 1],
    [9.62, 0.76, 3.81, 0],
    [15.42, 0.7, 4.12, 1],
    [-14.7, 6.74, 3.6, 0],
    [13.73, 6.86, 3.55, 0],
    [-10.2, -5.9, 4.52, 0],
    [9.03, -4.05, 4.34, 1],
    [-2.34, -5.21, 4.01, 0],
  ])
    tree(x, z, h, !!f)
  const plane = new T.PlaneGeometry(1, 1)
  for (let k = 0; k < 2; k++) {
    const a = new T.InstancedMesh(plane, k ? bloom : leafy, matrices[k].length)
    matrices[k].forEach((mx, i) => {
      a.setMatrixAt(i, mx)
      a.setColorAt(i, colors[k][i])
    })
    a.receiveShadow = true
    a.castShadow = true
    p.add(a)
  }
}
const waterShader = {
  name: 'JadeCanal',
  uniforms: {
    color: { value: new T.Color('#668f80') },
    tDiffuse: { value: null as T.Texture | null },
    textureMatrix: { value: new T.Matrix4() },
    uTime: { value: 0 },
    uRain: { value: 1 },
  },
  vertexShader: `uniform mat4 textureMatrix;varying vec4 vMirror;varying vec2 vP;void main(){vMirror=textureMatrix*vec4(position,1.);vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,uRain;uniform vec3 color;varying vec4 vMirror;varying vec2 vP;
 float hash(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5453);}
 void main(){vec2 p=vP;float t=uTime;vec2 cell=floor(p*2.5);vec2 delta=fract(p*2.5)-vec2(.25+.5*hash(cell),.25+.5*hash(cell+39.4));float phase=fract(t*.62+hash(cell+2.));float rr=length(delta);float ring=(1.-smoothstep(.012,.048,abs(rr-phase*.53)))*(1.-phase)*uRain;float wave=sin(p.y*20.+t*.97+sin(p.x*1.9))*sin(p.x*3.3+t*.58);vec2 uv=vMirror.xy/max(vMirror.w,.00001);uv+=vec2(wave*.0011+ring*.0014,sin(p.y*13.+t+sin(p.x*4.))*.0031+ring*.0028);
 vec4 mirrored=texture2D(tDiffuse,clamp(uv,.001,.999));vec3 refl=mix(vec3(.30,.40,.38),mirrored.rgb,mirrored.a);vec3 jade=mix(color*.75,color*1.08,.5+.5*sin(p.y*1.5+p.x*.2));vec3 col=mix(jade,refl,.53)+vec3(.046,.066,.056)*(ring+.23*max(0.,wave));gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
}
export function channel(p: G) {
  const rt = new T.WebGLRenderTarget(1104, 600, { type: T.UnsignedByteType, depthBuffer: true, samples: 0 })
  const u = T.UniformsUtils.clone(waterShader.uniforms)
  u.tDiffuse.value = rt.texture
  const mat = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: waterShader.vertexShader,
    fragmentShader: waterShader.fragmentShader,
  })
  const mirror = moveable(mesh(p, new T.PlaneGeometry(33.96, 4.12), mat))
  mirror.castShadow = false
  mirror.receiveShadow = false
  mirror.rotation.x = -Math.PI / 2
  mirror.position.set(0, 0.005, 4.01)
  const ortho = new T.OrthographicCamera(),
    persp = new T.PerspectiveCamera(),
    eye = new T.Vector3(),
    forward = new T.Vector3(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    corner = new T.Vector4(),
    base = new T.Vector3()
  let last = -10,
    force = true
  mirror.onBeforeRender = (renderer, scene, cam) => {
    if (!force && Math.abs(u.uTime.value - last) < 0.085) return
    force = false
    last = u.uTime.value
    mirror.getWorldPosition(base)
    cam.getWorldPosition(eye)
    if (eye.y < base.y) return
    const virtual = cam instanceof T.OrthographicCamera ? ortho : persp
    cam.getWorldDirection(forward)
    forward.y = -forward.y
    eye.y = 2 * base.y - eye.y
    virtual.position.copy(eye)
    virtual.up.setFromMatrixColumn(cam.matrixWorld, 1)
    virtual.up.y = -virtual.up.y
    virtual.lookAt(eye.clone().add(forward))
    virtual.updateMatrixWorld()
    virtual.projectionMatrix.copy(cam.projectionMatrix)
    u.textureMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(virtual.projectionMatrix)
      .multiply(virtual.matrixWorldInverse)
      .multiply(mirror.matrixWorld)
    plane.set(new T.Vector3(0, 1, 0), -base.y - 0.006).applyMatrix4(virtual.matrixWorldInverse)
    clip.set(...(plane.normal.toArray() as [number, number, number]), plane.constant)
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(cam.projectionMatrixInverse)
    const divisor = clip.dot(corner)
    if (Math.abs(divisor) < 0.00001) return
    clip.multiplyScalar(2 / divisor)
    const e = virtual.projectionMatrix.elements
    e[2] = clip.x - e[3]
    e[6] = clip.y - e[7]
    e[10] = clip.z - e[11]
    e[14] = clip.w - e[15]
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert()
    const current = renderer.getRenderTarget(),
      shadow = renderer.shadowMap.autoUpdate
    mirror.visible = false
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(rt)
    renderer.render(scene, virtual)
    renderer.setRenderTarget(current)
    renderer.shadowMap.autoUpdate = shadow
    mirror.visible = true
  }
  const mint = paint('#a1b2a3', 0.47)
  for (let i = 0; i < 65; i++) {
    const x = rand(-16.8, 16.8),
      z = pick([rand(2.2, 2.59), rand(5.58, 5.84)])
    curved(
      p,
      [
        [x, 0.024, z],
        [x + 0.15, 0.024, z + 0.027],
        [x + rand(0.23, 0.65), 0.024, z + 0.008],
      ],
      0.009,
      mint,
      4,
    )
  }
  return {
    uniforms: u,
    invalidate() {
      force = true
    },
  }
}
export function wake(p: G) {
  const w = moveable(group(p))
  const mat = new T.MeshBasicMaterial({
    color: '#c4d1b9',
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  })
  for (const d of [-1, 1])
    for (let j = 0; j < 3; j++)
      curved(
        w,
        [
          [-0.7 - j * 0.56, 0.025, d * 0.44],
          [-1.56 - j * 0.56, 0.025, d * 0.53],
          [-2.53 - j * 0.56, 0.025, d * (0.7 + j * 0.11)],
        ],
        0.011,
        mat,
        8,
      )
  return w
}
export function weatherFX(p: G) {
  const count = 1350,
    buf = new Float32Array(count * 6),
    drops = new T.BufferGeometry()
  drops.setAttribute('position', new T.BufferAttribute(buf, 3))
  const rm = new T.LineBasicMaterial({
    color: '#a8b7b3',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  })
  const rain = new T.LineSegments(drops, rm)
  rain.frustumCulled = false
  p.add(rain)
  const snowBuf = new Float32Array(count * 3)
  const sg = new T.BufferGeometry()
  sg.setAttribute('position', new T.BufferAttribute(snowBuf, 3))
  const snow = new T.Points(
    sg,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uSize: { value: 2.9 } },
      vertexShader:
        'uniform float uSize;void main(){gl_PointSize=uSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'void main(){float a=1.-smoothstep(.20,.50,length(gl_PointCoord-.5));if(a<.02)discard;gl_FragColor=vec4(.96,.97,.93,a*.8);}',
    }),
  )
  snow.frustumCulled = false
  p.add(snow)
  const data = Array.from({ length: count }, () => [
    rand(-17.3, 17.3),
    rand(0, 14),
    rand(-7.65, 7.65),
    rand(0.75, 1.21),
  ])
  const petals = new T.InstancedMesh(
    new T.PlaneGeometry(0.09, 0.058),
    new T.MeshBasicMaterial({ color: '#c9908b', side: T.DoubleSide }),
    83,
  )
  p.add(petals)
  const ob = new T.Object3D()
  return (t: number, mode: string) => {
    breeze.value = t
    rain.visible = mode === 'rain'
    snow.visible = mode === 'snow'
    if (rain.visible || snow.visible) {
      for (let i = 0; i < count; i++) {
        const [x, h, z, r] = data[i]
        const dy = (((h - t * (rain.visible ? 5.65 : 0.74) * r) % 14) + 14) % 14
        if (rain.visible) {
          buf.set([x + dy * 0.095, dy, z, x + (dy + 0.23) * 0.095, dy + 0.23, z + 0.008], 6 * i)
        } else
          snowBuf.set(
            [x + 0.29 * Math.sin(t * 0.64 + h) + dy * 0.03, dy, z + 0.19 * Math.cos(t * 0.43 + x)],
            3 * i,
          )
      }
      if (rain.visible) drops.attributes.position.needsUpdate = true
      else sg.attributes.position.needsUpdate = true
    }
    for (let i = 0; i < 83; i++) {
      const [x, h, z] = data[i]
      const drifting = i < 21
      ob.position.set(
        x + Math.sin(t * 0.44 + i) * 0.24,
        drifting ? 0.1 + ((((h - t * 0.16) % 2.1) + 2.1) % 2.1) : z > 2 && z < 5.92 ? 0.037 : 0.431,
        drifting ? z : z * 0.37 + 3.9,
      )
      ob.rotation.set(-1.42 + (drifting ? 0.5 * Math.sin(t + i) : 0), i * 0.73, t * 0.19 + i)
      ob.updateMatrix()
      petals.setMatrixAt(i, ob.matrix)
    }
    petals.instanceMatrix.needsUpdate = true
    petals.visible = mode !== 'snow'
  }
}
