import * as THREE from 'three'

// Tileable smooth value fields plus the gap between two nearest bubble centres.
// Paying for the cell search once keeps the many foam scales inexpensive.
function oceanNoise() {
  const n = 128, size = n * 4
  let state = 78571
  const random = () => (state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296
  const samples = Float32Array.from({ length: n * n * 4 }, random)
  const bytes = new Uint8Array(size * size * 4)
  const index = (x: number, y: number) => ((x & (n - 1)) + (y & (n - 1)) * n) * 4
  const slope = (x: number) => x * x * (3 - 2 * x)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x >> 2, v = y >> 2, f = slope(x / 4 - u), g = slope(y / 4 - v)
    const k = (x + y * size) * 4
    for (let a = 0; a < 3; a++) {
      const lo = samples[index(u, v) + a] * (1 - f) + samples[index(u + 1, v) + a] * f
      const hi = samples[index(u, v + 1) + a] * (1 - f) + samples[index(u + 1, v + 1) + a] * f
      bytes[k + a] = Math.round(255 * (lo * (1 - g) + hi * g))
    }
    let d1 = 10, d2 = 10
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = (x >> 3) + i, b = (y >> 3) + j
      const h = index(a & 63, b & 63)
      const dx = a + .08 + .84 * samples[h + 2] - x / 8
      const dy = b + .08 + .84 * samples[h + 3] - y / 8
      const d = dx * dx + dy * dy
      if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
    }
    bytes[k + 3] = Math.round(255 * Math.exp(-6 * (Math.sqrt(d2) - Math.sqrt(d1))))
  }
  const texture = new THREE.DataTexture(bytes, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.generateMipmaps = true
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

// A polar grid, finest in the breaking surf around the tree and progressively
// coarser out to the foot of the mountains.
function seaGeometry() {
  const sectors = 320, rows = 200
  const vertices = new Float32Array((rows + 1) * sectors * 3)
  const faces = new Uint16Array(rows * sectors * 6)
  for (let j = 0; j <= rows; j++) {
    const radius = j < 154 ? .008 + .14 * j : 21.568 + .14 * (Math.pow(1.14, j - 154) - 1) / .14
    for (let i = 0; i < sectors; i++) {
      const a = i / sectors * Math.PI * 2, v = j * sectors + i
      vertices[3 * v] = radius * Math.cos(a)
      vertices[3 * v + 2] = radius * Math.sin(a)
      if (j < rows) {
        const w = j * sectors + ((i + 1) % sectors)
        faces.set([v, w, v + sectors, w, w + sectors, v + sectors], v * 6)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  geo.setIndex(new THREE.BufferAttribute(faces, 1))
  return geo
}

const currents = /* glsl */ `
  uniform sampler2D seaNoise;
  uniform float t;
  vec4 sampleTide(vec2 q) {
    return texture2D(seaNoise, q / 128.);
  }
  vec2 turn(vec2 p, float a) {
    float c = cos(a), s = sin(a);
    return mat2(c,s,-s,c) * p;
  }
  // Twist the noise along streamlines. The logarithm keeps the tangential
  // stretch roughly constant over the entire basin.
  vec2 stream(vec2 p, float r) {
    return turn(p, 3.55 * log(r + 1.) + .082 * t);
  }
  float wave(vec2 p, out float breaker) {
    float r = length(p);
    float a = atan(p.y, p.x);
    vec2 q = stream(p, r);
    vec3 current = sampleTide(.32 * q + vec2(.015 * t, .08 * t)).rgb - .5;
    vec3 swell = sampleTide(.73 * q + .8 * current.rb + vec2(-.14 * t, .06 * t)).rgb - .5;
    vec3 gust = sampleTide(turn(p,.086*t) * 1.74 + vec2(.13,.47) * t).rgb - .5;
    float phase = r * 1.59 + 3. * a + .29 * t + 2.07 * current.r + .84 * swell.r + .41 * gust.g;
    float crown = .5 + .5 * cos(phase);
    breaker = crown * crown * crown;
    float low = sin(r * .82 + 2. * a + .19 * t + 1.9 * current.g);
    float height = (breaker - .36) * (.52 + .29 * current.b)
      + .14 * low + .18 * current.g + .16 * swell.b + (.11 + .19 * breaker) * gust.b;
    float outer = smoothstep(17., 45., r);
    float ocean = .31 * sampleTide(p * vec2(.6,1.) + vec2(.08,-.41) * t).r - .15;
    return mix(height, ocean, outer) - 2.2 * exp(-.085 * r * r);
  }
`

const vertexShader = /* glsl */ `
  ${currents}
  varying vec3 wp;
  void main() {
    float crest;
    wp = vec3(position.x, wave(position.xz, crest), position.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  }
`
const fragmentShader = /* glsl */ `
  ${currents}
  uniform vec3 horizon;
  uniform float mood;
  varying vec3 wp;
  float sq(float a) { return a * a; }
  void main() {
    float eclipse = 1. - step(.49,abs(mood - 1.));
    float stars = step(1.5,mood);
    vec2 p = wp.xz;
    float r = length(p);
    float a = atan(p.y, p.x);
    vec2 q = stream(p, r);
    vec3 V = normalize(cameraPosition - wp);
    float coast = 1. - smoothstep(13., 36., r);
    float crest;
    float height = wave(p, crest);
    vec3 eddy = sampleTide(q * .55 + vec2(.022,-.13) * t).rgb - .5;
    vec2 spin = q + eddy.rg * .38;
    vec4 foam = sampleTide(spin * 1.41 + vec2(-.09,.23) * t);
    vec4 white = sampleTide(spin * 3.06 + foam.gr * .82 - t * vec2(.18,.11));
    vec4 froth = sampleTide(spin * 7.87 - white.rg * .9 + vec2(.12,-.32) * t);
    vec4 bubbles = sampleTide(p * 16.73 + eddy.rg + foam.gb * .88 + t * .42);
    vec2 wind = turn(p,.086*t) + .24 * eddy.rg;
    vec3 chop = sampleTide(wind * vec2(1.82,2.98) + vec2(-.48,.56) * t).rgb - .5;
    vec4 spray = sampleTide(wind * 5.62 - .88 * chop.rg + vec2(.28,.6) * t);
    vec4 brine = sampleTide(wind * 11.63 + 1.75 * spray.bg + .29 * t);
    vec3 surface = vec3(p.x, .57 * height, p.y);
    vec3 N = normalize(cross(dFdx(surface), dFdy(surface)));
    if (N.y < 0.) N = -N;
    N.xz += .66 * chop.rg + .32 * (white.rg - .5) + .49 * (spray.rb - .5) + .23 * (brine.gb - .5);
    N = normalize(N);
    vec3 R = reflect(-V, N);
    float fresnel = pow(1. - clamp(dot(N,V),0.,1.), 3.);
    float glitter = .5 + .5 * R.y;
    float pool = smoothstep(-.42,.58, height + .38 * eddy.g + .17 * chop.b);
    float fleck = .55 * (white.g - .5) + .34 * (froth.b - .5) + .16 * (bubbles.b - .5) + .38 * (brine.r - .5);
    float filigree = .36 * foam.a + .43 * white.a + .29 * froth.a + .31 * spray.a + .23 * brine.a;
    float whorl = .5 + .5 * sin(4.12 * r + 6. * a + .63 * t + 3.6 * eddy.g + 1.36 * fleck);
    float broken = .42 * eddy.b + .41 * (foam.b - .5) + .28 * fleck + .44 * chop.b + .42 * (spray.g - .5);
    float surf = smoothstep(.78,1.18,.78 * crest + broken + .38 * filigree + .17 * whorl) * coast;
    float frothy = smoothstep(.75, 1.09, broken + .26 * whorl + .64 * filigree) * (coast * .68 + .07);
    float caps = clamp(surf + frothy, 0., 1.);

    vec3 deep = mix(vec3(.003,.016,.043),vec3(.016,.008,.025),eclipse);
    deep = mix(deep, vec3(.005,.016,.061),stars);
    vec3 shallows = mix(vec3(.004,.108,.135), vec3(.126,.042,.054),eclipse);
    shallows = mix(shallows,vec3(.011,.104,.224),stars);
    vec3 sky = mix(vec3(.081,.19,.233), vec3(.213,.067,.062),eclipse);
    sky = mix(sky,vec3(.035,.098,.21), stars);
    vec3 pale = mix(vec3(.49,.89,.84),vec3(1.,.41,.18),eclipse);
    pale = mix(pale,vec3(.18,1.04,1.39),stars);
    vec3 gold = mix(vec3(2.26,.54,.009),vec3(1.6,.212,.017),eclipse);
    vec3 hot = mix(gold,vec3(.028,.53,1.23),stars);

    vec3 color = mix(deep, shallows, pool * (.5 + .65 * glitter) * (.63 + .37 * coast));
    color += sky * (.02 + fresnel * .46) * smoothstep(-.17,.72,R.y);
    color += shallows * coast * (.14 * whorl + .41 * filigree * pool);
    // Broken silhouette of the central column in the water.
    float shadow = smoothstep(-3.,3.,p.y) * exp(-sq((p.x + 1.68 * N.x + 1.2 * eddy.b) / (1.78 + .085 * r)));
    color *= (1. - .67 * shadow) * (.47 + .34 * glitter);

    // Submerged fire. Turbulent ribbons refract under the rolling surface
    // and break up into a cellular network on the slopes of each wave.
    float phi = 2.17 * r + 4. * a + .4 * t + 2.8 * eddy.r + .96 * fleck + .56 * foam.r + .67 * chop.r;
    float line = .5 + .5 * sin(phi);
    float thread = pow(line, 83.) + .48 * pow(.5 + .5 * sin(2.2 * phi - .8 * a + .5 * white.r), 44.);
    float heat = (1. - smoothstep(7., 16.5, r)) * smoothstep(.5, 4.6, r)
      * smoothstep(.05,.77,.46 + .71 * eddy.g + .36 * (foam.b - .5) + .14 * chop.g);
    float caustic = heat * (.086 * pow(line,9.) + (1.41 * thread + .075 * filigree * filigree) * (.24 + 1.08 * filigree));
    color += caustic * hot;
    color = mix(color, pale * (.26 + .67 * pool + .56 * fleck + .43 * (brine.g-.5)) + .029 * hot * heat,
      caps * (.61 + .34 * spray.b));

    // A wide glitter path from the sky, fragmented by wind ripples.
    float sunPath = exp(-sq((p.x - 6.1 + .5 * eddy.x + 2.4 * N.x) / (2.7 + .103 * r)));
    sunPath += .34 * exp(-sq((p.x + 8.1 - 2.8 * N.x) / (2.4 + .033 * r)));
    float skyGlow = pow(max(0.,R.y), 3.) * .19;
    vec3 L = normalize(vec3(.18,.37,-1.));
    vec3 H = normalize(V + L);
    float spec = max(0., dot(N,H));
    float micro = smoothstep(.67,.92,.56 + .6 * chop.g + .53 * fleck + .21 * eddy.b);
    float sun = sunPath * (.002 + (skyGlow + .019) * (.16 + 3.5 * micro) + .62 * pow(spec,54.))
      * (1. - .54 * shadow);
    color += gold * sun * (1. - .82 * stars);
    color += pale * (.23 * micro * pow(max(0.,R.y), 5.) + .17 * pow(spec,172.)) * (.74 + .26 * coast);

    gl_FragColor = vec4(color, 1.);
    #include <tonemapping_fragment>
    float fog = smoothstep(19.,47.,r + 3.6 * eddy.g + 1.8 * chop.b);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, horizon * (.86 + .28 * fog + .24 * eddy.r), fog);
    gl_FragColor.a = 1. - smoothstep(106.,216.,r);
    #include <colorspace_fragment>
  }
`

export function createSea(scene: THREE.Scene) {
  const horizons = [0x39606b, 0x5a2d32, 0x153660].map(value => new THREE.Color(value))
  const uniforms = {
    seaNoise: {value: oceanNoise()},
    t: {value: 0},
    mood: {value: 0},
    horizon: {value: horizons[0]}
  }
  const grid = seaGeometry()
  // The outer shelf must not cut off the drifting mist cards at their centres.
  // Preserve near-field depth for spray, crags and the waterline at the roots.
  const nearCount = 154 * 320 * 6
  grid.addGroup(0, nearCount, 0)
  grid.addGroup(nearCount, grid.index!.count - nearCount, 1)
  const ocean = new THREE.Mesh(grid, [
    new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader}),
    new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false})
  ])
  ocean.renderOrder = -2
  ocean.name = 'Tanggu • maelstrom'
  scene.add(ocean)

  const spray = new THREE.BufferGeometry()
  const droplets = new Float32Array(11520 * 3)
  for (let i = 0; i < droplets.length; i++) {
    const n = Math.sin(15.461 * i + 2.164) * 23631.489
    droplets[i] = n - Math.floor(n)
  }
  spray.setAttribute('position', new THREE.BufferAttribute(droplets, 3))
  const spindrift = new THREE.Points(spray, new THREE.ShaderMaterial({
    uniforms, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: /* glsl */ `
      ${currents}
      varying float alpha;
      void main() {
        float f = fract(position.y + t * (.58 + .53 * position.z));
        float small = fract(position.z * 921.);
        float jet = fract(position.x * 761.);
        float angle = floor(position.x*93.) * (6.283185 / 93.);
        float a = angle - t * (.29 / 3.) + .082 * (1. - f) + .085 * (jet-.5);
        float r = (6.283185 * floor(position.z * 3. + 3.) - 3. * angle) / 1.59;
        if (position.z < .31) r = 4.94 + 2.08 * small;
        r += .62 * (position.y - .5) + .51 * f;
        vec2 p = r * vec2(cos(a), sin(a));
        float crest;
        float y = wave(p, crest);
        float plume = .38 + .62 * pow(.5 + .5 * sin(angle*13. + 4.*t),2.);
        y += 4. * f * (1. - f) * (.13 + 1.28 * small * small) * plume;
        alpha = (.31 + .53 * crest) * sin(f * 3.141592);
        vec4 mv = viewMatrix * vec4(p.x, y, p.y, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((43. + 61. * jet) / -mv.z, 1., 5.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float alpha;
      void main() {
        vec2 v = gl_PointCoord * 2. - 1.;
        gl_FragColor = vec4(.62,.95,1., alpha * (1. - smoothstep(.05,1.,dot(v,v))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  spindrift.frustumCulled = false
  spindrift.name = 'Tanggu • spindrift'
  scene.add(spindrift)

  return (time: number, mood: number) => {
    uniforms.t.value = time
    uniforms.mood.value = mood
    uniforms.horizon.value = horizons[mood] ?? horizons[0]
  }
}
