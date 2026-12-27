import * as T from 'three'
import {
  P,
  group,
  mesh,
  box,
  rounded,
  ell,
  cyl,
  rod,
  torus,
  sign,
  wire,
  wood,
  stone,
  rock,
  brick,
  tile,
  metal,
  iron,
  bronze,
  soft,
  pick,
  between,
  rand,
  TAU,
  bake,
  protect,
  surface,
  canvas,
  sfont,
  cfont,
  motion,
} from './craft'
import { person, table, lantern, festoon, banyan } from './life'
import { railing } from './architecture'
export const climateUniform = { value: 0 },
  clockUniform = { value: 0 }
export let wetRoad: T.Mesh
export const wetMaterial = new T.ShaderMaterial({
  uniforms: {
    climate: climateUniform,
    tm: clockUniform,
    mirrorImage: { value: null as T.Texture | null },
    mirrorProjection: { value: new T.Matrix4() },
  },
  vertexShader: `uniform mat4 mirrorProjection;varying vec4 reflected;varying vec3 pos;void main(){vec4 wp=modelMatrix*vec4(position,1.);pos=wp.xyz;reflected=mirrorProjection*wp;gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader: `
 varying vec3 pos;varying vec4 reflected;uniform sampler2D mirrorImage;uniform float climate,tm;
 float hash(vec2 p){return fract(sin(dot(p,vec2(121.3,274.1)))*43758.545);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float rip(vec2 p,float d){p*=d;vec2 i=floor(p),v=fract(p)-.5;float k=hash(i),t=fract(tm*.63+k),r=length(v+(k-.5)*.31);return exp(-abs(r-.43*t)*61.)*(1.-t);}
 float refl(float x,float z,float width){return exp(-abs(pos.x-x)*width)*exp(-abs(pos.z-z)*.42);}
 void main(){vec2 q=pos.xz;float g=noise2(q*7.)*.42+noise2(q*29.)*.36+hash(floor(q*117.))*.22;float track=exp(-abs(abs(pos.z-5.20)-.49)*8.)+exp(-abs(abs(pos.z-6.74)-.49)*8.);
 vec3 col=vec3(.026,.034,.053)*(.77+g*.60);float ripple=rip(q,1.3)+.54*rip(q+13.9,2.6)+.24*rip(q+7.4,4.7);
 float smear=noise2(vec2(q.x*3.5,q.y*12.0)+vec2(tm*.03,0.))*.56+noise2(vec2(q.x*11.,q.y*53.))*.44;
 vec3 shine=vec3(.87,.27,.12)*(refl(-7.0,3.3,1.12)+refl(6.7,3.,1.15))+vec3(.92,.55,.21)*(refl(-14.1,3.7,1.6)+refl(12.,4.,1.6)+refl(-1.6,4.2,1.25))+vec3(.10,.52,.60)*refl(1.5,4.,1.05);
 col+=shine*(.055+smear*smear*.86+track*.085)+vec3(.10,.13,.18)*(ripple*.24+track*.09);
 vec2 reflUV=reflected.xy/max(reflected.w,1e-5);
 vec2 wobble=vec2(noise2(q*vec2(6.,23.))-.5,noise2(q*vec2(4.,19.)+.03*tm)-.5)*.0048;
 vec3 mirrored=texture2D(mirrorImage,clamp(reflUV+wobble+vec2(ripple*.0011),vec2(.002),vec2(.998))).rgb;
 float pool=smoothstep(.19,.79,noise2(q*vec2(.88,1.39))*.63+noise2(q*6.1)*.34);
 col=mix(col,col*.48+mirrored*.73,.28+.61*pool+track*.07);
 if(climate>.5&&climate<1.5)col=vec3(.235,.21,.193)*(.79+.41*g)+shine*.20;
 if(climate>1.5){float cap=smoothstep(.16,.65,noise2(q*.87)+g*.29-track*.53);col=mix(vec3(.17,.17,.19),vec3(.61,.67,.72)*(.88+.12*g),cap);}
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
})
export const fallen: T.Object3D[] = []
const leafPaint = ['#886848', '#ac8456', '#626c4a']
function lamp(p: P, x: number, z: number, h = 3.7) {
  cyl(p, x, 0.2, z, 0.153, 0.4, '#495151')
  cyl(p, x, h / 2, z, 0.065, h, '#63706a')
  wire(
    p,
    [
      [x, h - 0.37, z],
      [x, h, z],
      [x + 0.17, h + 0.15, z],
      [x + 0.6, h + 0.15, z],
    ],
    0.048,
    metal,
    9,
  )
  rounded(p, x + 0.64, h + 0.08, z, 0.47, 0.14, 0.23, '#58635f')
  ell(p, x + 0.63, h, z, 0.2, 0.054, 0.1, soft)
}
function scooter(p: P, x: number, z: number, rot: number, c: string) {
  const g = group(p)
  g.position.set(x, 0.06, z)
  g.rotation.y = rot
  for (const xx of [-0.49, 0.44]) {
    const w = cyl(g, xx, 0.208, 0, 0.212, 0.124, '#30333b')
    w.rotation.x = Math.PI / 2
    for (const s of [-1, 1]) ell(g, xx, 0.208, s * 0.071, 0.108, 0.109, 0.019, '#949b95')
  }
  rounded(g, -0.21, 0.46, 0, 0.79, 0.33, 0.36, '#507879')
  rounded(g, 0.28, 0.49, 0, 0.24, 0.14, 0.34, '#9a9e8e')
  rod(g, [0.43, 0.27, 0], [0.29, 0.96, 0], 0.064, metal)
  rod(g, [0.31, 0.98, -0.26], [0.31, 0.98, 0.26], 0.032, iron)
  ell(g, -0.19, 0.671, 0, 0.3, 0.086, 0.175, '#423b34')
  rounded(g, -0.54, 0.84, 0, 0.49, 0.47, 0.53, c)
  box(g, -0.54, 1.09, 0, 0.52, 0.049, 0.57, '#514b39')
  ell(g, 0.37, 0.9, 0, 0.085, 0.069, 0.11, soft)
}
function utility(p: P, x: number, z: number, h: number) {
  cyl(p, x, h / 2, z, 0.104, h, '#796e5e')
  for (const dy of [0, 0.55]) {
    box(p, x, h - dy, z, 1.42, 0.093, 0.117, '#6b655a')
    for (const k of [-1, 0, 1]) {
      const xx = x + k * 0.54
      cyl(p, xx, h + 0.12 - dy, z, 0.041, 0.24, bronze)
      for (let j = 0; j < 3; j++) cyl(p, xx, h + 0.09 + j * 0.052 - dy, z, 0.069, 0.037, '#bfc1ad')
    }
  }
  cyl(p, x + 0.27, h - 1.45, z, 0.215, 0.62, '#78817b')
  for (let j = 0; j < 6; j++) cyl(p, x + 0.27, h - 1.73 + j * 0.1, z, 0.235, 0.033, '#5a6b68')
  box(p, x, h - 3.3, z + 0.13, 0.23, 0.41, 0.08, '#caa870')
}
export function streets(p: P) {
  box(p, 0, -0.23, 0, 34.64, 0.42, 15.48, rock)
  box(p, 0, -0.025, -0.1, 34.61, 0.13, 15.28, stone)
  const rd = mesh(p, new T.PlaneGeometry(34.5, 3.89), wetMaterial, 0, 0.058, 5.78)
  rd.rotation.x = -Math.PI / 2
  wetRoad = rd
  protect(rd)
  // Weathered blue flagstones and chipped curb along both traffic lanes.
  const slabs = surface('plaster', 1, 1, '#717a80')
  slabs.roughness = 0.4
  slabs.metalness = 0.16
  slabs.onBeforeCompile = (s) => {
    s.uniforms.pavementClimate = climateUniform
    s.uniforms.pavementTime = clockUniform
    s.vertexShader =
      'varying vec3 stonePos;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 vec4 stoneLocal=vec4(position,1.);
 #ifdef USE_INSTANCING
 stoneLocal=instanceMatrix*stoneLocal;
 #endif
 stonePos=(modelMatrix*stoneLocal).xyz;`,
      )
    s.fragmentShader =
      'varying vec3 stonePos;uniform float pavementClimate,pavementTime;float grain(vec2 p){return fract(sin(dot(p,vec2(41.55,269.81)))*13462.63); }\n' +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
 float grit=grain(floor(stonePos.xz*79.0))*.38+grain(floor(stonePos.xz*22.0))*.34+grain(floor(stonePos.xz*5.1))*.28;roughnessFactor=pavementClimate<.5?.19+.23*grit:.77;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
 if(pavementClimate<.5){
 vec2 q=stonePos.xz*1.85;float f=fract(pavementTime*.48+grain(floor(q)));float r=length(fract(q)-.5);
 float rings=exp(-49.*abs(r-f*.43))+exp(-69.*abs(r-f*.31))*.52+exp(-95.*abs(r-f*.20))*.26;
 totalEmissiveRadiance+=vec3(.092,.13,.14)*rings*(1.-f)*.32;
 totalEmissiveRadiance+=vec3(.26,.094,.029)*exp(-abs(stonePos.x-1.85)*3.0)*grit*.52;
 }else if(pavementClimate>1.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.55,.59),smoothstep(.35,.72,grit)*.70);}`,
        )
  }
  for (let i = 0; i < 44; i++) {
    const x = -16.96 + i * 0.79
    box(p, x, 0.108, 3.39, 0.771, 0.16, 0.85, pick(['#7c807c', '#747b7a', '#777c79', '#80837e']))
    box(p, x, 0.071, 3.89, 0.765, 0.19, 0.2, '#99998b')
    box(p, x, 0.07, 7.64, 0.764, 0.15, 0.16, '#80847d')
  }
  for (let i = -8; i <= 8; i++) box(p, i * 1.98, 0.061, 5.94, 0.86, 0.009, 0.04, '#baa88a')
  for (let i = 0; i < 9; i++) box(p, -12.07, 0.066, 4.17 + i * 0.405, 1.47, 0.009, 0.194, '#b9b4a2')
  for (const xx of [-14, -8, 0, 8, 15]) {
    box(p, xx, 0.074, 4.09, 0.6, 0.018, 0.28, '#282e31')
    for (let i = -3; i < 4; i++) box(p, xx + i * 0.071, 0.088, 4.09, 0.029, 0.018, 0.255, '#777b73')
  }
  for (const xx of [-5, 9]) {
    cyl(p, xx, 0.073, 5.2, 0.34, 0.019, '#4d5352')
    const ring = torus(p, xx, 0.087, 5.2, 0.287, 0.012, '#909087')
    ring.rotation.x = -Math.PI / 2
    for (let k = -2; k <= 2; k++) box(p, xx + k * 0.084, 0.087, 5.2, 0.026, 0.012, 0.36, '#777d76')
  }
  for (let i = 0; i < 18; i++) {
    if (i % 6 === 2) continue
    const xx = -16.66 + i * 1.95
    cyl(p, xx, 0.295, 3.79, 0.066, 0.48, '#424641')
    cyl(p, xx, 0.395, 3.79, 0.069, 0.09, '#d4b764')
    ell(p, xx, 0.555, 3.79, 0.072, 0.052, 0.072, '#8a8c7a')
  }
  for (const xx of [-14.8, -1.6, 11.6]) lamp(p, xx, 3.47)
  for (const xx of [-8.8, 7.3]) {
    railing(p, xx, xx + 2.24, 0.13, 7.56, '#82867a', 0.49)
  }
  // The central stair winds to a second landing, then continues beneath the viaduct.
  for (let i = 0; i < 19; i++) {
    const y = 0.12 + i * 0.178,
      z = 3.19 - i * 0.353
    box(p, 1.07, y / 2, z, 2.18, y, 0.369, slabs)
    box(p, 1.07, y + 0.005, z + 0.162, 2.21, 0.033, 0.059, '#a7a799')
    if (i % 3 === 0) {
      for (const s of [-1, 1]) {
        const xx = 1.07 + s * 1.16
        cyl(p, xx, y + 0.29, z, 0.054, 0.6, '#7a7763')
        ell(p, xx, y + 0.61, z, 0.084, 0.075, 0.083, bronze)
      }
    }
  }
  for (const s of [-1, 1])
    rod(p, [1.07 + s * 1.16, 0.73, 3.21], [1.07 + s * 1.16, 3.94, -3.21], 0.047, bronze)
  for (let k = 0; k < 3; k++) {
    box(p, -0.93, 1.05 + k * 0.35, -3.7 - k * 0.78, 6.1, 2.1 + k * 0.7, 1.1, stone)
    box(p, 5.35, 1.25 + k * 0.34, -4.1 - k * 0.86, 5.15, 2.5 + k * 0.68, 1.2, stone)
  }
  box(p, -13.84, 0.76, -3.45, 5.64, 1.51, 6.55, stone)
  box(p, -13.83, 1.54, -3.47, 5.83, 0.17, 6.68, slabs)
  for (let k = 0; k < 9; k++) {
    let y = 0.16 + k * 0.155
    box(p, -12.98, y / 2, 2.72 - k * 0.33, 2.42, y, 0.35, slabs)
  }
  banyan(p, -14.83, 1.64, -0.72, 1.22)
  banyan(p, 13.73, 0.98, -3.84, 1.23)
  banyan(p, 1.17, 3.55, -5.06, 0.83)
  for (let k = 0; k < 9; k++) {
    const x = -16.0 + k * 0.48
    wire(
      p,
      [
        [x, 1.49, -0.2],
        [x + 0.06, 0.78, -0.15],
        [x - 0.24, 0.31, -0.08],
        [x - 0.41, 0.12, 0.17],
      ],
      0.027,
      '#5a5c45',
      7,
    )
  }
  const leaves = group(p)
  for (let j = 0; j < 85; j++) {
    const l = ell(
      leaves,
      between(-16.48, 16.6),
      0.203,
      between(3.1, 3.83),
      0.052,
      0.008,
      0.021,
      pick(leafPaint),
    )
    l.rotation.y = rand() * TAU
  }
  bake(leaves)
  fallen.push(leaves)
  for (const a of [
    [-11.18, 0.15, 3.36],
    [2.56, 0.14, 3.0],
    [9.45, 0.11, 2.8],
    [-5.37, 0.14, 3.29],
    [-15.76, 0.15, 3.47],
    [15.13, 0.14, 3.22],
    [1.12, 1.014, 1.43],
    [1.17, 2.03, -0.7],
  ])
    person(p, a[0], a[1], a[2], between(0.77, 0.97), false, true, a[2] > 2)
  const walker = person(p, 1.57, 0.27, 2.83, 0.83, false, true, true)
  motion.push({
    update: (t) => {
      const progress = 0.5 + 0.43 * Math.sin(t * 0.13 - 0.64),
        step = progress * 15.6
      walker.position.set(
        1.62,
        0.139 + Math.floor(step) * 0.178 + Math.sin(Math.PI * (step % 1)) * 0.072,
        3.19 - step * 0.353,
      )
      walker.rotation.y = Math.cos(t * 0.13 - 0.64) > 0 ? Math.PI : 0
    },
  })
  utility(p, -11.61, 1.75, 5.43)
  utility(p, 11.1, 1.77, 5.04)
  utility(p, -16.31, -2.42, 7.1)
  for (let j = 0; j < 5; j++) {
    const hh = (j % 2) * 0.52
    wire(
      p,
      [
        [-11.61 + ((j % 3) - 1) * 0.49, 5.57 - hh, 1.75],
        [-3.66, 4.14 - hh, 1.83 + j * 0.09],
        [4.66, 4.04 - hh, 1.97 + j * 0.07],
        [11.1 + ((j % 3) - 1) * 0.49, 5.2 - hh, 1.77],
      ],
      0.0125,
      '#37333a',
      23,
    )
    wire(
      p,
      [
        [-16.31 + ((j % 3) - 1) * 0.49, 7.23 - hh, -2.42],
        [-14.54, 5.81 - hh, -0.47],
        [-11.61 + ((j % 3) - 1) * 0.49, 5.58 - hh, 1.75],
      ],
      0.015,
      '#40383d',
      12,
    )
  }
  scooter(p, -4.46, 2.83, -0.35, '#cfaa46')
  scooter(p, 10.11, 2.69, 0.32, '#507698')
  cyl(p, 3.58, 0.42, 3.56, 0.113, 0.58, '#b24d3e')
  ell(p, 3.58, 0.73, 3.56, 0.142, 0.11, 0.14, '#c95a44')
  rod(p, [3.38, 0.43, 3.56], [3.78, 0.43, 3.56], 0.085, '#a44939')
}

const acrylic = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  uniforms: {},
  vertexShader:
    'varying vec3 nn;varying vec3 vv;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);nn=normalize(normalMatrix*normal);vv=-mv.xyz;gl_Position=projectionMatrix*mv;}',
  fragmentShader:
    'varying vec3 nn;varying vec3 vv;void main(){float f=pow(max(1.-abs(dot(normalize(nn),normalize(vv))),1e-5),3.);gl_FragColor=vec4(.64,.83,.81,.008+.095*f);}',
})
export function subterranean(p: P) {
  const base = -4.54,
    ceil = -0.42
  box(p, 0, base - 0.17, 0, 34.64, 0.34, 15.48, rock)
  box(p, -6.45, (base + ceil) / 2, -1.8, 21.72, ceil - base, 10.9, rock)
  box(p, 10.91, (base + ceil) / 2, -2.76, 12.85, ceil - base, 9.89, rock)
  box(p, -6.46, -2.71, 3.89, 20.9, 3.97, 0.19, tile)
  box(p, -6.46, -2.52, 4.0, 20.9, 0.19, 0.036, '#ad4941')
  box(p, -6.46, -2.72, 4, 20.9, 0.077, 0.04, '#ba9d5d')
  box(p, -6.46, -3.9, 4.66, 20.95, 0.95, 1.41, stone)
  box(p, -6.46, -3.407, 4.65, 21.08, 0.11, 1.57, '#bdb9a7')
  for (let i = 0; i < 99; i++) {
    box(p, -16.82 + i * 0.212, -3.337, 5.19, 0.177, 0.029, 0.21, '#d5ac57')
    for (const j of [-1, 1])
      ell(p, -16.82 + i * 0.212, -3.312, 5.19 + j * 0.054, 0.019, 0.011, 0.019, '#debd76')
  }
  for (const z of [5.36, 6.31]) {
    box(p, -6.5, base + 0.16, z, 20.97, 0.11, 0.077, iron)
    box(p, -6.5, base + 0.249, z, 21.0, 0.079, 0.111, '#9a9b90')
  }
  for (let i = 0; i < 40; i++) box(p, -16.69 + i * 0.52, base + 0.069, 5.82, 0.135, 0.1, 1.45, '#625147')
  for (const xx of [-14.3, -8.5, -3.2, 1.92]) {
    box(p, xx, -2.94, 4.34, 1.59, 0.119, 0.42, wood)
    box(p, xx, -2.68, 4.12, 1.56, 0.35, 0.071, wood)
    for (const k of [-1, 1]) box(p, xx + k * 0.61, -3.16, 4.33, 0.084, 0.43, 0.28, iron)
  }
  for (const xx of [-14.7, -12.8, -10.3, -6.33, -3.89, -1.59, 0.57, 2.78])
    person(p, xx, -3.348, 4.78, between(0.77, 0.92))
  for (const xx of [-16.81, -12.64, -8.46, -4.29, -0.13, 3.67]) {
    wire(
      p,
      [
        [xx, -3.4, 4.05],
        [xx, -1.55, 4.05],
        [xx, -0.98, 4.36],
        [xx, -0.66, 5.13],
        [xx, -0.58, 6.39],
        [xx, -0.56, 7.62],
      ],
      0.084,
      '#8f958d',
      16,
    )
    box(p, xx, -0.454, 6.05, 0.14, 0.15, 3.17, '#858c85')
  }
  for (const xx of [-14.64, -9.82, -4.9, 0.27]) {
    box(p, xx, -0.7, 4.74, 3.51, 0.14, 0.46, '#787b73')
    box(p, xx, -0.793, 4.74, 3.35, 0.05, 0.33, soft)
    for (let j = 0; j < 14; j++)
      box(p, xx - 1.61 + j * 0.249, -0.833, 4.74, 0.045, 0.034, 0.34, '#777b73')
  }
  for (const xx of [-10.77, -4.9]) rod(p, [xx, -0.55, 5.01], [xx, -1.53, 5.01], 0.027, iron)
  box(p, -7.83, -1.89, 5.05, 7.7, 0.82, 0.151, '#333e3d')
  sign(
    p,
    -7.83,
    -1.87,
    5.13,
    7.54,
    0.73,
    '(渝) 洪崖雨巷站',
    '#d1d4bc',
    '#253c3d',
    'HONGYA YUXIANG STA.',
    'station',
  )
  sign(p, -14.59, -1.88, 5.01, 3.47, 0.57, '← 2号线 · 李子坝', '#235049', '#e2d9b7', '', 'station')
  sign(p, 0.65, -1.88, 5.01, 3.78, 0.57, '防空洞老街出口 →', '#5d3932', '#eed3a1', '', 'station')
  // Cut the air-raid shelter vault on a longitudinal plane towards the viewer.
  const caveX = 10.65,
    span = 5.59
  box(p, caveX, -2.56, 2.39, 11.83, 4.02, 0.29, brick)
  box(p, caveX, base + 0.07, 5.0, 11.95, 0.16, 5.0, stone)
  for (const side of [-1, 1]) box(p, caveX + side * span, -2.7, 4.7, 0.48, 3.67, 4.78, brick)
  // Annular stone voussoirs share a continuous elliptical intrados.
  const vault = (a: number, r: number, z: number) => [
    caveX + (span + r) * Math.cos(a),
    -2.64 + (2.19 + r) * Math.sin(a),
    z,
  ]
  const indices = [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1,
    6, 5,
  ]
  for (const zz of [2.66, 4.86, 7.15])
    for (let j = 0; j < 37; j++) {
      const a = (j * Math.PI) / 37 + 0.002,
        b = ((j + 1) * Math.PI) / 37 - 0.002
      const verts = [
        vault(a, 0, zz - 0.157),
        vault(b, 0, zz - 0.157),
        vault(b, 0.235, zz - 0.157),
        vault(a, 0.235, zz - 0.157),
        vault(a, 0, zz + 0.157),
        vault(b, 0, zz + 0.157),
        vault(b, 0.235, zz + 0.157),
        vault(a, 0.235, zz + 0.157),
      ]
      const geom = new T.BufferGeometry()
      geom.setAttribute('position', new T.Float32BufferAttribute(verts.flat(), 3))
      geom.setIndex(indices)
      geom.computeVertexNormals()
      mesh(p, geom, pick(['#917358', '#a88767', '#8b6a52', '#9c7b60']))
    }
  const vaultShell: number[] = []
  for (let j = 0; j < 48; j++) {
    const a = (j * Math.PI) / 48,
      b = ((j + 1) * Math.PI) / 48
    const a0 = vault(a, 0.24, 2.51),
      a1 = vault(a, 0.24, 7.21),
      b0 = vault(b, 0.24, 2.51),
      b1 = vault(b, 0.24, 7.21)
    vaultShell.push(...a0, ...b0, ...a1, ...b0, ...b1, ...a1)
  }
  const shell = new T.BufferGeometry()
  shell.setAttribute('position', new T.Float32BufferAttribute(vaultShell, 3))
  shell.computeVertexNormals()
  const vm = new T.MeshStandardMaterial({ color: '#7b5d48', side: T.DoubleSide, roughness: 0.94 })
  mesh(p, shell, vm)
  for (const [xx, zz] of [
    [7.13, 5.88],
    [10.02, 6.11],
    [13.2, 6.0],
    [11.67, 3.79],
  ])
    table(p, xx, base + 0.17, zz, 0.93, true)
  for (const xx of [6.96, 9.33, 12.26, 14.62]) lantern(p, xx, -1.8, 5.38, 0.82, true)
  festoon(p, 5.42, -1.36, 15.7, -1.37, 6.76, 15)
  box(p, 10.55, -1.085, 7.01, 4.98, 0.66, 0.16, '#493228')
  sign(
    p,
    10.55,
    -1.085,
    7.1,
    4.87,
    0.59,
    '防空洞老火锅',
    '#572a21',
    '#ffc576',
    'CHONGQING SHELTER  ·  HOT POT',
  )
  sign(p, 7.26, -2.21, 2.57, 2.63, 0.46, '★ 人防防空洞 · 1969 ★', '#3e4841', '#ddc38e')
  sign(p, 14.11, -2.39, 2.58, 2.02, 0.62, '鲜毛肚 · 嫩鸭血', '#7f4233', '#f5cd8b')
  for (const xx of [6.86, 11.24, 14.19]) {
    const l = new T.PointLight('#ff9b55', 3.4, 5, 1.7)
    l.position.set(xx, -2.63, 5.18)
    p.add(l)
  }
  for (const xx of [-12.77, -4.13]) {
    const l = new T.PointLight('#c8c6ac', 2.05, 5.2, 1.6)
    l.position.set(xx, -1.42, 5.35)
    p.add(l)
  }
  // Rock end sections and drainage running along the exposed right edge.
  for (const xx of [-16.99, 4.42, 16.93]) {
    box(p, xx, -2.48, 5.65, xx === 4.42 ? 0.51 : 0.59, 4.06, 4.05, rock)
    for (let j = 0; j < 8; j++)
      box(
        p,
        xx,
        -4.36 + j * 0.48,
        7.69,
        xx === 4.42 ? 0.45 : 0.56,
        0.066,
        0.048,
        pick(['#94816c', '#695849', '#a08c74']),
      )
  }
  for (const yy of [-3.78, -3.36]) {
    rod(p, [17.35, yy, -7.3], [17.35, yy, 7.0], 0.083, metal)
    for (let k = 0; k < 7; k++) {
      const fl = cyl(p, 17.35, yy, -6.55 + k * 2.14, 0.123, 0.08, bronze)
      fl.rotation.x = Math.PI / 2
    }
  }
  // Side glazing with minimal corner fittings and a shallow clear front lip.
  for (const side of [-1, 1]) {
    const g = mesh(p, new T.PlaneGeometry(15.45, 4.1), acrylic, side * 17.39, -2.47, 0)
    g.rotation.y = (side * Math.PI) / 2
    protect(g)
  }
  const front = mesh(p, new T.PlaneGeometry(34.73, 4.17), acrylic, 0, -2.45, 7.784)
  protect(front)
  for (const yy of [-4.5, -0.419]) box(p, 0, yy, 7.78, 34.72, 0.025, 0.023, '#9da9a3')
}
export function pedestal(p: P) {
  const walnut = surface('wood', 1, 1, '#533c32')
  box(p, 0, -5.55, 0, 35.75, 1.12, 16.52, walnut)
  box(p, 0, -6.14, 0, 35.42, 0.16, 16.23, '#282430')
  box(p, 0, -4.94, 0, 35.85, 0.11, 16.63, bronze)
  box(p, 0, -4.82, 0, 35.49, 0.15, 16.22, '#393039')
  box(p, 0, -6.035, 0, 35.78, 0.043, 16.56, metal)
  for (const xx of [-16.0, 16.0]) for (const zz of [-6.17, 6.17]) cyl(p, xx, -6.35, zz, 0.55, 0.3, iron)
  box(p, 0.24, -5.48, 8.305, 10.86, 0.81, 0.085, bronze)
  const plate = canvas(1024, 90),
    ctx = plate.getContext('2d')!,
    polish = ctx.createLinearGradient(0, 0, 997, 75)
  polish.addColorStop(0, '#a78c5b')
  polish.addColorStop(0.39, '#d5b47b')
  polish.addColorStop(0.71, '#b99a66')
  polish.addColorStop(1, '#ccad75')
  ctx.fillStyle = polish
  ctx.fillRect(0, 0, 1024, 90)
  for (let j = 0; j < 2300; j++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65,45,29,.09)' : 'rgba(255,230,180,.16)'
    ctx.fillRect(rand() * 1024, rand() * 90, between(2, 66), 0.45)
  }
  ctx.strokeStyle = '#6f5739'
  ctx.lineWidth = 1.4
  ctx.strokeRect(6, 5, 1012, 80)
  ctx.fillStyle = '#3a3029'
  ctx.textAlign = 'center'
  ctx.font = 'bold 41px ' + cfont
  ctx.fillText('重庆山城 · 都市立体剖面', 512, 47)
  ctx.font = '600 12px ' + sfont
  ctx.fillText('C H O N G Q I N G    8 D    R A I N    B O X      /      1 : 1 5 0', 512, 71)
  const plateMap = new T.CanvasTexture(plate)
  plateMap.colorSpace = T.SRGBColorSpace
  plateMap.anisotropy = 8
  mesh(
    p,
    new T.PlaneGeometry(10.56, 0.73),
    new T.MeshStandardMaterial({
      map: plateMap,
      bumpMap: plateMap,
      bumpScale: 0.015,
      roughness: 0.37,
      metalness: 0.52,
    }),
    0.24,
    -5.48,
    8.357,
  )
  for (const xx of [-4.98, 5.46])
    for (const yy of [-5.75, -5.2]) ell(p, xx, yy, 8.367, 0.048, 0.048, 0.021, '#5c503c')
  sign(p, 14.32, -5.48, 8.281, 2.09, 0.31, 'CQ — 008', '#46382e', '#dac299', '', 'plain')
  for (const xx of [-17.4, 17.4]) {
    box(p, xx, -5.53, 8.292, 0.41, 0.88, 0.05, bronze)
    for (const yy of [-5.81, -5.29]) ell(p, xx, yy, 8.33, 0.054, 0.054, 0.016, '#5f513d')
  }
}
