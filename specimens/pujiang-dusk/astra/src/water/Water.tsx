import { useEffect, useMemo, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as T from "three";
import { WIDTH, DEPTH, northBank, southBank } from "../scene/coast";
import { makeDepthMap } from "../scene/terrain";
import {
  bindShow,
  showGLSL,
  poolGLSL,
  type ShowUniforms,
} from "../scene/lightShow";
import type { Settings } from "../settings";
import { useHeightfield, unpackHeight } from "./useHeightfield";
import { useRiverReflection } from "./useRiverReflection";

function riverGrid(nx: number, nz: number) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * WIDTH,
        z = T.MathUtils.lerp(northBank(x), southBank(x), j / nz);
      positions.push(x, 0.012, z);
      uv.push(0.5 + x / WIDTH, 0.5 + z / DEPTH);
      if (i < nx && j < nz) {
        const a = j * (nx + 1) + i,
          b = a + nx + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  return g;
}
const shared =
  `
uniform sampler2D uHeight;uniform float uTime,uWave,uStep;varying vec2 vUv;varying vec3 worldP;
` +
  unpackHeight +
  `
float waves(vec2 p){return sin(p.y*28.+p.x*5.+uTime*1.1+1.1*sin(p.x*6.))*.42+sin(p.x*17.-p.y*47.-uTime*1.31)*.25+sin(p.x*27.+p.y*64.+uTime*2.+sin(p.x*19.))*.18+sin(p.x*42.-p.y*94.-uTime*1.7)*.1;}
float h(vec2 coord){return .072*readPair(texture2D(uHeight,coord).rg)+.0037*uWave*waves((coord-.5)*vec2(6.,3.85));}
`;
const vert =
  shared +
  `
void main(){vUv=uv;worldP=position+vec3(0.,h(uv),0.);gl_Position=projectionMatrix*viewMatrix*vec4(worldP,1.);}
`;
const frag =
  shared +
  showGLSL +
  poolGLSL +
  `
uniform sampler2D uMirror;uniform mat4 uMirrorMatrix;uniform float uNight,uSpeed;uniform vec4 uBoat;
void main(){
 vec2 p=worldP.xz;float d=uStep;
 vec2 grad=vec2((h(vUv+vec2(d,0.))-h(vUv-vec2(d,0.)))/(12.*d),(h(vUv+vec2(0.,d))-h(vUv-vec2(0.,d)))/(7.70*d));
 vec4 screen=uMirrorMatrix*vec4(worldP,1.);vec2 st=screen.xy/screen.w;
 vec2 reflUV=clamp(st+vec2(grad.x*.074+grad.y*.016,grad.y*.096),.001,.999);
 vec3 reflection=texture2D(uMirror,reflUV).rgb;
 float grain=waves(p+vec2(.74,.33));
 vec3 water=mix(vec3(.086,.193,.176),vec3(.018,.073,.092),uNight)*(1.+grain*.14);
 vec3 n=normalize(vec3(-grad.x,1.,-grad.y)),v=normalize(cameraPosition-worldP);
 vec3 c=mix(water,reflection,.49+.20*pow(1.-max(0.,dot(n,v)),2.));
 c+=mix(vec3(.066,.070,.040),vec3(.029,.048,.055),uNight)*smoothstep(.27,.74,grain);
 if(uShow>.5){
  float spread=.42-.24*cos(uShowTime*showTau/20.-.3);
  for(int j=0;j<5;j++){
    vec2 delta=(p-uPools[j]+grad*.029)/vec2(.052,.093);
    float spot=exp(-dot(delta,delta));
    c+=mix(uShowBody,uShowAccent,float(j)*.25)*spot*spread*(.51+.35*grain);
  }
 }
 vec2 dir=normalize(uBoat.zw),del=p-uBoat.xy;
 float aft=-dot(del,dir),side=abs(dot(del,vec2(-dir.y,dir.x)));
 float wing=exp(-pow((side-(.021+.23*aft))/.022,2.))*(1.-smoothstep(.17,.73,aft))*smoothstep(.04,.14,aft);
 float tail=exp(-side*side/.0015)*exp(-abs(aft-.20)*9.)*smoothstep(.10,.18,aft);
 c=mix(c,vec3(.56,.70,.65),(.43*wing+.27*tail)*(.84+.16*sin(aft*103.-uTime*3.))*min(uSpeed,1.));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function Water({
  s,
  show,
  night,
  low,
  boat,
}: {
  s: Settings;
  show: ShowUniforms;
  night: boolean;
  low: boolean;
  boat: T.Vector4;
}) {
  const bed = useMemo(makeDepthMap, []),
    n = low ? 112 : 168,
    sim = useHeightfield(n, bed, 0.012),
    mirror = useRiverReflection(low, night);
  const geometry = useMemo(
    () => riverGrid(low ? 96 : 160, low ? 24 : 36),
    [low],
  );
  const material = useMemo(
    () =>
      new T.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          ...bindShow(show),
          uPools: show.pools,
          uHeight: sim.map,
          uMirror: { value: mirror.target.texture },
          uMirrorMatrix: { value: mirror.projection },
          uBoat: { value: boat },
          uTime: { value: 0 },
          uWave: { value: 1 },
          uStep: { value: 1 / n },
          uNight: { value: 1 },
          uSpeed: { value: 1 },
        },
      }),
    [sim.map, mirror, boat, n, show],
  );
  useEffect(() => () => bed.dispose(), [bed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  const { gl, camera } = useThree(),
    last = useRef(0);
  useEffect(() => {
    const canvas = gl.domElement,
      mouse = new T.Vector2(),
      caster = new T.Raycaster(),
      plane = new T.Plane(new T.Vector3(0, 1, 0), -0.012),
      point = new T.Vector3();
    const disturb = (event: PointerEvent) => {
      const now = performance.now();
      if (event.type === "pointermove" && now - last.current < 24) return;
      const r = canvas.getBoundingClientRect();
      mouse.set(
        ((event.clientX - r.left) / r.width) * 2 - 1,
        1 - ((event.clientY - r.top) / r.height) * 2,
      );
      caster.setFromCamera(mouse, camera);
      if (
        !caster.ray.intersectPlane(plane, point) ||
        Math.abs(point.x) >= WIDTH / 2 ||
        point.z < northBank(point.x) ||
        point.z > southBank(point.x)
      )
        return;
      last.current = now;
      sim.poke(
        point.x / WIDTH + 0.5,
        point.z / DEPTH + 0.5,
        (event.type === "pointerdown" ? 0.53 : 0.21) * s.ripple,
      );
      canvas.dataset.waterHits = String(
        Number(canvas.dataset.waterHits || 0) + 1,
      );
    };
    canvas.addEventListener("pointermove", disturb, { passive: true });
    canvas.addEventListener("pointerdown", disturb, { passive: true });
    return () => {
      canvas.removeEventListener("pointermove", disturb);
      canvas.removeEventListener("pointerdown", disturb);
    };
  }, [camera, gl, s.ripple, sim.poke]);
  useFrame(({ clock, gl }) => {
    const u = material.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uWave.value = s.wave;
    u.uNight.value = night ? 1 : 0;
    u.uSpeed.value = s.speed;
    if (sim.steps.current % 12 === 0)
      gl.domElement.dataset.rippleSteps = String(sim.steps.current);
  });
  return <mesh geometry={geometry} material={material} />;
}
