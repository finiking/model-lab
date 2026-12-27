import { useEffect, useMemo, useRef, useCallback } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";

const unpack = `
float readPair(vec2 p){return (dot(floor(p*255.+.5),vec2(256.,1.))-32768.)/30000.;}
vec2 writePair(float x){float n=floor(clamp(x,-1.,1.)*30000.+32768.5);return vec2(floor(n/256.),mod(n,256.))/255.;}
`;
export const unpackHeight = unpack;
const stepShader =
  `
precision highp float; varying vec2 vUV;
uniform sampler2D uFront,uBed;uniform vec2 uTexel,uHit;uniform float uForce,uReset,uTide;
` +
  unpack +
  `
float height(vec2 uv,float center){return texture2D(uBed,uv).r*2.5-1.15>uTide?center:readPair(texture2D(uFront,uv).rg);}
void main(){
 if(uReset>.5){gl_FragColor=vec4(writePair(0.),writePair(0.));return;}
 vec4 state=texture2D(uFront,vUV);float at=readPair(state.rg),last=readPair(state.ba);
 float sum=height(vUV+vec2(uTexel.x,0.),at)+height(vUV-vec2(uTexel.x,0.),at)+height(vUV+vec2(0.,uTexel.y),at)+height(vUV-vec2(0.,uTexel.y),at)-4.*at;
 float edge=clamp(min(min(vUV.x,1.-vUV.x),min(vUV.y,1.-vUV.y))*45.,0.,1.);
 float next=at+(at-last)*mix(.84,.977,edge)+.31*sum;
 vec2 d=(vUV-uHit)*vec2(1.2,1.);float r=dot(d,d);
 next+=uForce*(exp(-r*5200.)-.31*exp(-r*1700.));
 if(texture2D(uBed,vUV).r*2.5-1.15>uTide+.01)next=0.;
 gl_FragColor=vec4(writePair(next),writePair(at));}`;
export function useHeightfield(size: number, bed: T.Texture, tide: number) {
  const gl = useThree((s) => s.gl);
  const sim = useMemo(() => {
    const options = {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthBuffer: false,
      stencilBuffer: false,
      type: T.UnsignedByteType,
    };
    const targets = [
      new T.WebGLRenderTarget(size, size, options),
      new T.WebGLRenderTarget(size, size, options),
    ];
    const uniforms = {
      uFront: { value: targets[0].texture },
      uBed: { value: bed },
      uTexel: { value: new T.Vector2(1 / size, 1 / size) },
      uHit: { value: new T.Vector2(-10, -10) },
      uForce: { value: 0 },
      uReset: { value: 1 },
      uTide: { value: 0 },
    };
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader:
        "varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: stepShader,
      depthWrite: false,
      depthTest: false,
      blending: T.NoBlending,
    });
    const scene = new T.Scene(),
      geometry = new T.PlaneGeometry(2, 2),
      camera = new T.Camera();
    scene.add(new T.Mesh(geometry, material));
    return {
      targets,
      uniforms,
      scene,
      geometry,
      material,
      camera,
      index: 0,
      init: false,
      carry: 0,
      map: { value: targets[0].texture },
    };
  }, [size, bed]);
  const touch = useRef({ x: -10, y: -10, power: 0 }),
    count = useRef(0);
  useEffect(
    () => () => {
      sim.targets.forEach((t) => t.dispose());
      sim.geometry.dispose();
      sim.material.dispose();
    },
    [sim],
  );
  useFrame((_, dt) => {
    const s = sim,
      u = s.uniforms,
      step = 1 / (size >= 150 ? 60 : 40);
    s.carry += Math.min(dt, 0.065);
    if (s.init && s.carry < step) return;
    const previous = gl.getRenderTarget(),
      xr = gl.xr.enabled;
    gl.xr.enabled = false;
    if (!s.init) {
      u.uReset.value = 1;
      for (const [i, rt] of s.targets.entries()) {
        u.uFront.value = s.targets[1 - i].texture;
        gl.setRenderTarget(rt);
        gl.render(s.scene, s.camera);
      }
      u.uReset.value = 0;
      s.init = true;
    }
    u.uTide.value = tide;
    for (let k = 0; k < 3 && s.carry >= step; k++, s.carry -= step) {
      const front = s.index,
        back = 1 - front,
        p = touch.current;
      u.uFront.value = s.targets[front].texture;
      u.uHit.value.set(p.x, p.y);
      u.uForce.value = p.power;
      p.power = 0;
      gl.setRenderTarget(s.targets[back]);
      gl.render(s.scene, s.camera);
      s.index = back;
      count.current++;
    }
    gl.setRenderTarget(previous);
    gl.xr.enabled = xr;
    s.map.value = s.targets[s.index].texture;
  }, -2);
  const poke = useCallback((x: number, y: number, power: number) => {
    const p = touch.current;
    p.x = x;
    p.y = y;
    p.power = Math.min(0.85, Math.max(p.power, power));
  }, []);
  return {
    map: sim.map,
    poke,
    steps: count,
  };
}
