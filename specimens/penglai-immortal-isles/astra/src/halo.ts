import * as T from 'three'
import { canvasTexture, mesh, shared, PI, TAU, glow, V, scene } from './core'
export const center = new V(0, 18.9, -11.75)
const rings: T.Mesh[] = []
function face(layer: number) {
  const tex = canvasTexture(2048, 2048, (c) => {
    c.translate(1024, 1024)
    c.strokeStyle = c.fillStyle = '#fff'
    function arc(r: number, w: number, a = 0, b = TAU) {
      c.lineWidth = w
      c.beginPath()
      c.arc(0, 0, r, a, b)
      c.stroke()
    }
    function diamond(r: number, x: number, y: number, solid = false) {
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(0, r - y)
      c.lineTo(x, r)
      c.lineTo(0, r + y)
      c.lineTo(-x, r)
      c.closePath()
      solid ? c.fill() : c.stroke()
    }
    if (layer === 0) {
      for (const [r, w] of [
        [983, 4],
        [964, 8],
        [944, 2],
        [710, 7],
        [697, 3],
        [674, 3],
        [588, 3],
        [557, 7],
        [529, 2],
      ])
        arc(r, w)
      for (let j = 0; j < 8; j++) {
        c.save()
        c.rotate((j * PI) / 4)
        for (let i = 0; i < 3; i++) {
          const y = 756 + i * 54
          if (([7, 6, 2, 4, 0, 1, 5, 3][j] >> i) & 1) c.fillRect(-98, y, 196, 29)
          else {
            c.fillRect(-98, y, 81, 29)
            c.fillRect(17, y, 81, 29)
          }
        }
        for (let k = 0; k < 2; k++) {
          c.save()
          if (k) c.scale(-1, 1)
          c.lineWidth = 6
          c.beginPath()
          c.moveTo(132, 748)
          c.lineTo(162, 748)
          c.lineTo(197, 853)
          c.lineTo(227, 853)
          c.lineTo(219, 826)
          c.stroke()
          c.restore()
        }
        c.rotate(PI / 8)
        diamond(827, 54, 119)
        diamond(827, 25, 67, true)
        diamond(965, 21, 37, true)
        c.restore()
      }
    } else {
      for (let i = 0; i < 128; i++) {
        c.rotate(TAU / 128)
        c.fillRect(-3, 594, 6, i % 4 === 0 ? 64 : 26)
        if (i % 8 === 0) {
          diamond(656, 12, 19, true)
          diamond(528, 23, 45)
        }
      }
      for (let i = 0; i < 16; i++) {
        c.rotate(PI / 8)
        c.beginPath()
        c.lineWidth = 4
        c.moveTo(0, 348)
        c.quadraticCurveTo(36, 458, 95, 512)
        c.quadraticCurveTo(0, 550, -95, 512)
        c.quadraticCurveTo(-36, 458, 0, 348)
        c.stroke()
        diamond(478, 12, 46, true)
      }
      arc(356, 4)
      for (let j = 0; j < 8; j++) {
        c.rotate(PI / 4)
        arc(1012, 5, 0.034, 0.736)
        diamond(1009, 9, 13, true)
      }
    }
  })
  const mat = new T.ShaderMaterial({
    uniforms: { ...shared, layer: { value: layer }, dial: { value: tex } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D dial;uniform float power,mood,time,layer;
 void main(){
 vec2 q=v-.5;float a=atan(q.y,q.x);
 float rune=pow(max(.5+.5*cos(8.*a-5.*time),0.),6.);
 float line=texture2D(dial,v).a;
 vec3 c=layer<.5?vec3(2.88,1.16,.116):vec3(.51,1.9,1.4);
 c*=.87+power*(.59+1.73*rune);
 float aura=exp(-abs(length(q)-.413)*37.);
 float backing=(1.-smoothstep(.452,.49,length(q)))*smoothstep(.277,.353,length(q))*(1.-layer);
 float alpha=line*.985+.035*aura;
 float dark=backing*(1.-alpha)*.52;
 vec3 tint=mood<.5?vec3(.012,.112,.13):vec3(.078,.036,.024);
 gl_FragColor=vec4((c*alpha+tint*dark)/max(.00001,alpha+dark),alpha+dark);
 }`,
  })
  const o = mesh(new T.PlaneGeometry(22, 22), mat)
  o.position.copy(center)
  o.position.z += layer * 0.04
  o.renderOrder = 1 + layer
  rings.push(o)
}
export function halo() {
  face(0)
  face(1)
  glow(center.x, center.y, center.z + 0.4, 28, 0xffb53e, 0.26)
}
export function spin(t: number) {
  rings[0].rotation.z = 0.026 * t + shared.spin.value
  rings[1].rotation.z = -0.055 * t - shared.spin.value * 1.58
}
