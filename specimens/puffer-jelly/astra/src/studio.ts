import * as THREE from 'three';
import { clamp, editions, Simulation, smooth } from './study';

// The canvas stores logarithmic radiance so the white boxes can be much brighter than the bounce cards.
export function makeStudioEnvironment(renderer: THREE.WebGLRenderer) {
  const w = 768, h = 384, canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!, pixels = ctx.createImageData(w, h);
  const panel = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    angle: number,
    r: number,
    g: number,
    b: number,
    flag = false,
  ) => {
    const n = new THREE.Vector3(x, y, z).normalize(),
      right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), n).normalize();
    right.applyAxisAngle(n, angle);
    const up = new THREE.Vector3().crossVectors(n, right);
    return { n, right, up, rx, ry, r, g, b, flag };
  };
  const cards = [
    panel(.64, .14, .78, .28, .69, -.10, 0, 0, 0, true),
    panel(-.71, .39, -.62, .43, .50, .16, 0, 0, 0, true),
    panel(-.54, .81, .58, .53, .235, .20, 7.9, 7.55, 6.85),
    panel(.21, .97, -.34, .61, .17, -.32, 6.6, 6.85, 7.3),
    panel(.89, .34, -.42, .145, .72, -.14, 5.65, 5.10, 4.25),
    panel(-.92, -.11, .36, .43, .58, -.14, 1.55, .98, .53),
    panel(.34, -.16, .94, .32, .23, -.10, .80, .73, .61),
  ];
  const enc = (v: number) => Math.round(255 * Math.log1p(v) / Math.log(13));
  for (let j = 0; j < h; j++) {
    const phi = (j + .5) * Math.PI / h, y = Math.cos(phi), s = Math.sin(phi);
    for (let i = 0; i < w; i++) {
      const theta = ((i + .5) / w - .5) * Math.PI * 2, x = Math.cos(theta) * s, z = Math.sin(theta) * s;
      const floor = 1 - smooth(-.38, .28, y), top = smooth(.3, 1, y);
      let r = .105 + .62 * floor + .08 * top,
        g = .119 + .52 * floor + .085 * top,
        b = .133 + .40 * floor + .1 * top;
      for (const c of cards) {
        const k = x * c.n.x + y * c.n.y + z * c.n.z;
        if (k < .47) continue;
        const u = (x * c.right.x + y * c.right.y + z * c.right.z) / k,
          v = (x * c.up.x + y * c.up.y + z * c.up.z) / k;
        const du = Math.abs(u) - c.rx + .045, dv = Math.abs(v) - c.ry + .045;
        const d = Math.hypot(Math.max(du, 0), Math.max(dv, 0)) + Math.min(Math.max(du, dv), 0) - .045;
        const a = 1 - smooth(-.014, .023, d);
        if (!a) continue;
        if (c.flag) {
          const m = 1 - .88 * a;
          r *= m;
          g *= m;
          b *= m;
        } else {
          r += c.r * a;
          g += c.g * a;
          b += c.b * a;
        }
      }
      const n = (j * w + i) * 4;
      pixels.data[n] = enc(r);
      pixels.data[n + 1] = enc(g);
      pixels.data[n + 2] = enc(b);
      pixels.data[n + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const encoded = ctx.getImageData(0, 0, w, h).data, half = new Uint16Array(w * h * 4);
  const lookup = Array.from(
    { length: 256 },
    (_, i) => THREE.DataUtils.toHalfFloat(Math.expm1(i * Math.log(13) / 255)),
  );
  for (let i = 0; i < w * h; i++) {
    const src = ((h - 1 - Math.floor(i / w)) * w + i % w) * 4;
    for (let c = 0; c < 3; c++) half[i * 4 + c] = lookup[encoded[src + c]];
    half[i * 4 + 3] = 15360;
  }
  const hdr = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  hdr.minFilter = hdr.magFilter = THREE.LinearFilter;
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  hdr.needsUpdate = true;
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromEquirectangular(hdr);
  generator.dispose();
  hdr.dispose();
  return target;
}

// A continuous sweep joins the tabletop to the studio wall without a horizon seam.
function cyclorama() {
  const profile = [[16, 0], [-4.2, 0]], positions: number[] = [], indices: number[] = [];
  for (let i = 1; i <= 28; i++) {
    const turn = i / 28 * Math.PI * .5;
    profile.push([-4.2 - 3.4 * Math.sin(turn), 3.4 * (1 - Math.cos(turn))]);
  }
  profile.push([-7.6, 18]);
  for (let i = 0; i < profile.length; i++) {
    const [z, y] = profile[i];
    positions.push(-19, y, z, 19, y, z);
    if (i + 1 < profile.length) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function makeTable(scene: THREE.Scene) {
  const key = new THREE.DirectionalLight(0xfff3df, 1.72);
  key.position.set(-3.3, 6.2, 4.3);
  scene.add(key, key.target);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -4.5,
    right: 4.5,
    top: 4.5,
    bottom: -4.5,
    near: .2,
    far: 17,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00055;
  key.shadow.normalBias = .023;
  key.shadow.radius = 3.2;
  const rim = new THREE.DirectionalLight(0xffe7c6, 1.27);
  rim.position.set(3, 3, -4);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff9ec, 0xe6cbb2, .82));
  const sm = new THREE.ShadowMaterial({
    color: 0x7b6755,
    opacity: .048,
    transparent: true,
    depthWrite: false,
  });
  const sweep = cyclorama(), set = new THREE.Group();
  scene.add(set);
  const paper = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `varying vec3 point;varying vec2 screen;
      void main(){point=position;vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.0);screen=clip.xy/clip.w*.5+.5;gl_Position=clip;}`,
    fragmentShader: `varying vec3 point;varying vec2 screen;
      void main(){
        float roll=1.0-exp(-.18*max(0.0,point.y)),light=exp(-.035*dot(point.xz-vec2(-1.0,-1.6),point.xz-vec2(-1.0,-1.6)));
        float edge=smoothstep(0.0,.17,min(screen.x,1.0-screen.x));
        float tooth=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
        vec3 cream=mix(vec3(.78,.715,.60),vec3(.98,.955,.90),clamp(.63*light+.4*roll,0.0,1.0));
        gl_FragColor=vec4(cream,(.058+.026*tooth)*edge);
        #include <colorspace_fragment>
      }`,
  });
  const rollPaper = new THREE.Mesh(sweep, paper);
  rollPaper.renderOrder = -5;
  set.add(rollPaper);
  const receiver = new THREE.Mesh(sweep, sm);
  receiver.receiveShadow = true;
  receiver.renderOrder = -4;
  set.add(receiver);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      p: { value: 0 },
      alt: { value: 0 },
      sq: { value: 0 },
      tint: { value: new THREE.Color() },
      clock: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `varying vec2 coord;
    void main(){coord=position.xy*8.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec2 coord;uniform float p,alt,sq,clock;uniform vec3 tint;
    void main(){
      vec2 ground=vec2(coord.x,-coord.y);
      float radius=(1.0+.29*p)*(1.0+.17*alt+.38*max(sq,0.0));
      vec2 v=(ground-vec2(.06+.19*alt,-.03-.18*alt))/radius;
      float d=dot(v,v*vec2(.82,1.08));
      float inner=exp(-d*5.7)*.44*exp(-2.6*alt);
      float mid=exp(-d*1.32)*.225/(1.0+1.2*alt);
      vec2 penumbra=(ground-vec2(.48+.28*alt,-.46-.27*alt))/(radius*1.48);
      float wide=exp(-dot(penumbra,penumbra)*1.1)*.17/(1.0+.54*alt);
      float shade=clamp(inner+mid+wide+.21*exp(-d*8.2-2.5*alt),0.0,.82);
      vec2 f=(ground-vec2(.06,.17))/radius;
      float a=dot(f,f)>1e-10?atan(f.y,f.x):0.0;float wave=.07*sin(3.0*a+.3)+.035*sin(7.0*a+clock*.48);
      float ring=length(f*vec2(.94,1.02))-.97-wave;
      float strand=exp(-75.0*ring*ring)+.44*exp(-200.0*pow(abs(ring+.15+.032*cos(a*9.0)),2.0));
      float caustic=clamp((.195+.155*p)*strand*(.58+.42*cos(a-1.03))+.050*exp(-d*1.37),0.0,.40)*exp(-1.12*alt);
      vec3 shadowInk=vec3(.22,.177,.129);
      vec3 lightInk=mix(tint,vec3(1.0,.89,.64),.28);
      float alpha=shade+caustic*(1.0-shade);
      vec3 color=mix(shadowInk,lightInk,caustic/max(.001,alpha));
      gl_FragColor=vec4(color,alpha);
      #include <colorspace_fragment>
    }`,
  });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  table.scale.setScalar(8);
  table.rotation.x = -Math.PI / 2;
  table.renderOrder = -3;
  table.position.y = .002;
  scene.add(table);
  return (s: Simulation, azimuth: number) => {
    set.rotation.y = azimuth;
    table.position.x = s.x;
    table.position.z = s.z;
    mat.uniforms.p.value = clamp(s.p, 0, 1);
    mat.uniforms.sq.value = s.squash;
    mat.uniforms.alt.value = s.altitude;
    mat.uniforms.clock.value = s.time;
    mat.uniforms.tint.value.set(editions[s.edition].back);
    sm.opacity = .014 / (1 + s.altitude);
  };
}
