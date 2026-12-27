import * as THREE from 'three'

type Point = [number, number, number]
const PI = Math.PI, TAU = 2 * PI
const radial = (a: number, r: number, z: number, offset = 0): Point =>
  [Math.cos(a) * r - Math.sin(a) * offset, Math.sin(a) * r + Math.cos(a) * offset, z]
const axis = new THREE.Vector3(0, 1, 0)
const cube = new THREE.BoxGeometry()
const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 5)
const gem = new THREE.OctahedronGeometry(0.5)
const disc = new THREE.CylinderGeometry(0.5, 0.5, 1, 24)
const along = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2)

// The wheel, fixed towers, and instanced passenger cars are three separate batches.
// Each surface has a palette entry, light intensity and an LED circuit number.
class Batch {
  private p: number[] = []
  private n: number[] = []
  private c: number[] = []
  private ix: number[] = []
  add(shape: THREE.BufferGeometry, center: Point, size: Point, color: number, power: number,
      circuit = 0, rotation = new THREE.Quaternion()) {
    const offset = this.p.length / 3
    const world = new THREE.Matrix4().compose(new THREE.Vector3(...center), rotation, new THREE.Vector3(...size))
    const normal = new THREE.Matrix3().getNormalMatrix(world)
    const v = new THREE.Vector3()
    for (let i = 0; i < shape.attributes.position.count; ++i) {
      v.fromBufferAttribute(shape.attributes.position, i).applyMatrix4(world)
      this.p.push(v.x, v.y, v.z)
      v.fromBufferAttribute(shape.attributes.normal, i).applyNormalMatrix(normal)
      this.n.push(v.x, v.y, v.z)
      this.c.push(color, power, circuit)
    }
    if (shape.index) {
      for (let i = 0; i < shape.index.count; ++i) this.ix.push(shape.index.getX(i) + offset)
    } else {
      for (let i = 0; i < shape.attributes.position.count; ++i) this.ix.push(i + offset)
    }
  }
  beam(a: Point, b: Point, d: number, color: number, power: number, circuit = 0,
       depth = d, shape: THREE.BufferGeometry = cube) {
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    const len = v.length()
    if (!Number.isFinite(len) || len < 1e-5) return
    const rotation = new THREE.Quaternion().setFromUnitVectors(axis, v.normalize())
    this.add(shape, [(a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2], [d,len,depth], color, power, circuit, rotation)
  }
  ring(r: number, z: number, d: number, color: number, power: number, n = 96, circuit = 0) {
    for (let i = 0; i < n; ++i)
      this.beam(radial(TAU*i/n, r, z), radial(TAU*(i+1)/n, r, z), d, color, power, circuit)
  }
  finish() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('lamp', new THREE.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.ix)
    return g
  }
}

const schemes = [
  [0x193668, 0x6f9bd6, 0x2287ff, 0x96eaff, 0x46f2ff, 0xffc260,
   0xff3864, 0x30b0ff, 0xbc63ff, 0xff9538, 0x2bf6ca, 0xffcd60],
  [0x491e39, 0xca705b, 0xf32437, 0xffdf8e, 0xffb334, 0xff8232,
   0xff2733, 0xffd457, 0xfd355b, 0xff891e, 0xf74320, 0xffdb74],
  [0x466585, 0x9cb3d1, 0x3f80ce, 0xf7ffff, 0x6bacdf, 0xe6ab69,
   0xed5a5e, 0x44adff, 0xb08ed3, 0xfa9d6b, 0x4ad3ca, 0xffd570]
].map(row => row.map(c => new THREE.Color(c)))

function towers() {
  const f = new Batch()
  for (const face of [-1, 1]) {
    for (const side of [-1, 1]) {
      const x = 22*side, z = face*13
      f.add(cube, [x, -59.75, z], [7, 2.5, 7.8], 0, 1)
      f.add(cube, [x, -58.35, z], [6.4, .45, 7.3], 3, .9)
      f.add(cube, [x, -57.6, z], [5.6, 1.3, 6.6], 1, .7)
      f.add(cube, [x, -56.9, z], [5.6, .23, 6.6], 5, 2.5)
      f.beam([x,-57,z], [0,0,face*8.3], 2.6, 0, 1.6, 0, 3.5, tube)
      f.beam([x,-57,z+face*1.3], [0,0,face*9.6], 1.15, 1, .8, 0, 1.3, tube)
      for (const s of [-1, 1]) {
        f.beam([x+s*1.2,-57,z+face*.72], [s*1.2,0,face*9.02], .36, 4, 1.55, 1)
      }
      f.beam([x,-57,z+face*1.96], [0,0,face*10.26], .3, 3, 1.8, 1)
      for (let i = 1; i < 14; ++i) {
        const d = i/14
        f.add(gem, [x*d,-57*d,face*(10.3+4.7*d)], [.72,.91,.72], 5, 2)
      }
    }
    f.add(disc, [0,0,face*9.4], [9.1,2.2,9.1], 0, 1.7, 0, along)
    f.add(disc, [0,0,face*10.65], [7.7,.6,7.7], 2, 1, 0, along)
    f.ring(4.3,face*10.59,.49,5,2,48,2)
    f.ring(3.35,face*11.1,.34,3,2.4,48,2)
    f.add(gem, [0,0,face*11.4], [5.8,5.8,3.8], 3, 3.8, 2)
  }
  f.add(disc, [0,0,0], [6.6,18,6.6], 1, .75, 0, along)
  return f.finish()
}

function lattice() {
  const w = new Batch()
  const step = TAU/48
  // Parallel rims with crossing outer truss, spoke wires, chase lights and hinges.
  for (const face of [-1, 1]) {
    const z = face*1.95
    w.ring(54.65,z,.69,2,.92)
    w.ring(54.73,z+face*.38,.34,3,1.35,96,1)
    w.ring(51.25,z,.61,1,.8)
    w.ring(51.16,z+face*.35,.4,4,1.75,96,1)
    w.ring(49.9,z,.24,5,2.1,96,1)
    for (let i = 0; i < 48; ++i) {
      const a = step*i
      const inner = radial(a+step*.5,51.3,z)
      for (const k of [0, 1]) {
        w.beam(radial(a+k*step,54.65,z), inner, .22, 4, .85)
        w.beam(radial(a+k*step*.5,51.25,z), radial(a+(k?1:-1)*.08,5,z*.46), .097, 1, .72)
      }
      w.add(gem, radial(a + step*.5, 53.6, z+.24*face), [.78,.78,.78], 5, 3.4, 1)
    }
  }
  for (let i = 0; i < 48; i++) {
    const a = step*i
    w.beam(radial(a,54.65,-2.2),radial(a,54.65,4.62),.55,1,.75)
    w.beam(radial(a,54.65,1.95), radial(a+step,54.65,-1.95), .23,2,.99)
    w.beam(radial(a,51.25,-1.95),radial(a+step,51.25,1.95),.28,1,.9)
    w.add(gem, radial(a,54.65,4.66), [1.24,1.24,1.24], 5, 2, 1)
  }

  // Six dendritic arms. Faceted branches sit between two luminous edge rails.
  for (let i = 0; i < 6; ++i) {
    const a = (i * TAU) / 6 + PI/2
    const branch = (u: number, v: number, x: number, y: number, width: number, center = 3) => {
      w.beam(radial(a,u,0,v),radial(a,x,0,y),width*1.72,2,1.18,1,width*1.55)
      w.beam(radial(a,u,0,v),radial(a,x,0,y),width,center,1.2,1,width*1.64)
    }
    branch(2,0,49.7,0,1.43)
    for (const side of [-1,1]) {
      branch(18.1,0,28.2,side*11.4,1.12)
      branch(30,0,39.8,side*9.45,1.12)
      branch(38.6,0,44.6,side*5.76,.9)
      branch(23.4,side*5.97,28.4,side*6.2,.55,4)
      branch(34.86,side*4.68,35.2,side*9.35,.56,4)
      branch(4,0,12,side*4.7,.79,4)
      branch(12,side*4.7,18.65,0,.79,4)
      // Interwoven outline of a second smaller hexagonal star.
      w.beam(radial(a,15.5,0,0),radial(a,16.5,0,side*9.526),.62,5,1.7,1)
      w.beam(radial(a,16.5,0,side*9.526),radial(a,20.45,0,side*7.72),.46,5,1.7,1)
      w.add(gem,radial(a,28.2,0,side*11.4),[1.65,2.2,1.65],3,2.3,1)
      w.add(gem,radial(a,39.8,0,side*9.45),[1.65,2.1,1.65],3,2.3,1)
    }
    const b = a+PI/6
    for (const side of [-1,1]) {
      w.beam(radial(b,19,0),radial(b,26,0,side*2.15), .62, 4, 1.5, 1)
      w.beam(radial(b,26,0,side*2.15),radial(b,34.8,0), .51, 4, 1.5, 1)
      w.beam(radial(b,34.8,0),radial(b,50,0,side*6.3), .28, 2, 1.4, 1)
    }
    w.add(gem, radial(b,26,0), [2.15,5.3,2.15], 5, 3, 1,
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),b-PI/2))
    w.add(gem, radial(a,47.55,0), [3.34,5.85,3.34], 3, 2, 1,
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a-PI/2))
  }
  w.ring(7.4,1.6,.63,4,1.92,36,2)
  w.ring(7.4,-1.6,.63,4,1.92,36,2)
  return w.finish()
}

function capsule() {
  const b = new Batch()
  const round = new THREE.CylinderGeometry(.5,.5,1,10)
  const roof = new THREE.CylinderGeometry(.33,.5,1,10)
  const belly = new THREE.CylinderGeometry(.5,.34,1,10)
  b.beam([0,0,0], [0,-1,0], .34, 1, .85)
  b.add(roof, [0,-1.15,0], [3.86,.64,3.34], 6, 1.8)
  b.add(roof, [0,-.82,0], [2.84,.17,2.38], 3, 1.2)
  b.add(round,[0,-1.5,0],[3.91,.16,3.46],5,2.2)
  b.add(round,[0,-2.3,0],[3.45,1.75,3.08],6,1.25)
  b.add(round,[0,-3.14,0],[3.66,.21,3.28],3,1.25)
  b.add(belly,[0,-3.62,0],[3.64,.77,3.23],6,.73)
  b.add(round,[0,-4.02,0],[2.68,.16,2.43],0,1.3)
  for (let i = 0; i < 10; i++) {
    const angle = i*TAU/10
    b.add(cube,[Math.cos(angle)*1.69,-2.29,Math.sin(angle)*1.53],[.14,1.66,.16],0,.85)
  }
  return b.finish()
}

function glints(uniforms: THREE.ShaderMaterialParameters['uniforms']) {
  const coords: number[] = []
  const offsets: number[] = []
  const ix: number[] = []
  const star = (p: Point, size: number, seed: number, color: number) => {
    const n = coords.length / 3
    for (const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      coords.push(...p)
      offsets.push(x*size,y*size,seed,color)
    }
    ix.push(n,n+1,n+2,n,n+2,n+3)
  }
  for (const face of [-1,1]) {
    star([0,0,13.7*face],21,0,4)
    for (let i = 0; i < 6; ++i) {
      const a = TAU*i/6 + PI/2
      star(radial(a,47.5,3*face),10,i+1,4)
      star(radial(a+PI/6,26,3*face),7,i+7,5)
    }
  }
  for (let i = 0; i < 48; ++i) star(radial(TAU*i/48,54.7,5.5),4.2,13+i,5)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(coords,3))
  g.setAttribute('shine', new THREE.Float32BufferAttribute(offsets,4))
  g.setIndex(ix)
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      attribute vec4 shine;
      uniform float uTime, uAct, uDay;
      uniform vec3 uColors[12];
      varying vec2 vPoint;
      varying vec3 vLight;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        float twinkle = 0.5 + 0.5*sin(uTime * 2.8 + 1.782 * shine.z);
        float power = 0.31 + twinkle*twinkle + uAct;
        vPoint = sign(shine.xy);
        vLight = uColors[int(shine.w)] * power * (1. - .82*uDay);
        p.xy += shine.xy * (.76 + .42*uAct + .22*twinkle);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 vPoint;
      varying vec3 vLight;
      void main() {
        vec2 q = abs(vPoint);
        float d = length(q);
        float beam = (1. - smoothstep(0.,.026,min(q.x,q.y))) * (1. - smoothstep(0.,1.,d));
        float light = .28*exp(-d*4.8) + 1.18*exp(-d*19.) + .58*beam;
        gl_FragColor = vec4(vLight * light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
}

export function makeWheel(scene: THREE.Scene) {
  const base = new THREE.Group()
  base.name = '雪花摩天轮 · 120 m'
  base.position.set(125,61,-181)
  base.rotation.y = -.38
  scene.add(base)
  const uniforms = {
    uColors: {value: schemes[0]}, uAct: {value: 0}, uTime: {value: 0}, uDay: {value: 0}
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 lamp;
      uniform vec3 uColors[12];
      uniform float uTime, uAct, uDay;
      varying vec3 vLight;
      void main() {
        int tint = int(lamp.x);
        vec3 p = position;
        #ifdef USE_INSTANCING
          if (tint == 6) tint = 6 + gl_InstanceID % 6;
          p = (instanceMatrix * vec4(position,1.)).xyz;
        #endif
        float power = lamp.y;
        float r = length(p.xy);
        float sweep = 0.5 + 0.5*cos(.4*r - uTime*5.);
        if (lamp.z > .5) {
          if (lamp.z < 1.5)
            power *= .94 + .25*sweep + uAct*(.05 + sweep*sweep*.42);
          else
            power *= 1. + .36*sin(uTime*5.) + uAct;
        }
        vec3 n = normalMatrix * normal;
        float lighting = .57 + .3*abs(n.z) + .28*max(0., n.y - .25*n.x);
        vLight = uColors[tint] * lighting * mix(power, .36+.29*power, uDay);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 vLight;
      void main() {
        gl_FragColor = vec4(vLight,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const spinner = new THREE.Mesh(lattice(),mat)
  spinner.add(glints(uniforms))
  const pods = new THREE.InstancedMesh(capsule(),mat,48)
  pods.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  pods.frustumCulled = false
  base.add(new THREE.Mesh(towers(),mat),spinner,pods)
  const matrix = new THREE.Matrix4()
  const update = (time: number, mood: number, hero: number) => {
    const t = Number.isFinite(time) ? time : 0
    uniforms.uTime.value = t
    uniforms.uColors.value = schemes[mood] ?? schemes[0]
    uniforms.uAct.value = THREE.MathUtils.smoothstep(hero,.16,.28) * (1 - THREE.MathUtils.smoothstep(hero,.46,.58))
    uniforms.uDay.value = +(mood === 2)
    // The hangers follow the axle circle while the cabin floors stay horizontal.
    const angle = (t-4.5) * TAU / 96
    spinner.rotation.z = angle
    for (let i = 0; i < 48; ++i) {
      matrix.makeTranslation(...radial(angle + TAU*i/48,54.65,4.62))
      pods.setMatrixAt(i,matrix)
    }
    pods.instanceMatrix.needsUpdate = true
  }
  update(0,0,0)
  return update
}
