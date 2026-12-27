import { useEffect, useMemo } from "react";
import * as T from "three";
import { sites } from "./landmarks";
import { STREET } from "./coast";
import { bindShow, showGLSL, poolGLSL, type ShowUniforms } from "./lightShow";

// Fixtures are mounted around the upper observation sphere. All beams share a draw call.
function beamGeometry() {
  const p: number[] = [],
    uv: number[] = [],
    rig: number[] = [],
    idx: number[] = [];
  const ringRadius = 0.115,
    height = STREET + ((468 * 2.55) / 632) * 0.603 + 0.05;
  for (const [family, count] of [
    [0, 5],
    [1, 5],
  ]) {
    for (let j = 0; j < count; j++) {
      const lane = (2 * j) / (count - 1) - 1,
        a = lane * 1.23;
      const start = [
        sites.pearl.x + ringRadius * Math.sin(a),
        height,
        sites.pearl.z + ringRadius * Math.cos(a),
      ];
      const first = p.length / 3;
      for (const [across, along] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        p.push(...start);
        uv.push(across, along);
        rig.push(lane, family);
      }
      idx.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("rig", new T.Float32BufferAttribute(rig, 2));
  g.setIndex(idx);
  return g;
}
const vertex =
  showGLSL +
  poolGLSL +
  `
attribute vec2 rig;varying vec2 vBeam;varying float vPower,vMix;
void main(){
 float t=uShowTime*showTau/20.,lane=rig.x,down=rig.y;
 float turn=.35*sin(t)+.09*sin(2.*t),fan=.93+.24*cos(2.*t);
 float bearing=lane*fan+turn;
 vec3 upDir=normalize(vec3(sin(bearing)*1.54,.56+.67*cos(bearing),-.33-.30*cos(bearing)));
 vec2 pool=uPools[int(floor((lane+1.)*2.+.5))];vec3 reach=vec3(pool.x,.014,pool.y)-position;vec3 downDir=normalize(reach);
 vec3 dir=mix(upDir,downDir,down);
 float len=mix(1.77+.17*cos(lane*3.+t),length(reach),down);
 float along=uv.y;vec3 center=position+dir*(along*len);
 vec3 facing=normalize(cross(dir,normalize(cameraPosition-center)));
 float width=mix(.012,.079,along)*(1.-.24*down);
 vec3 world=center+facing*(2.*uv.x-1.)*width;
 vBeam=uv;vPower=mix(.57+.27*cos(t-.3),.42-.24*cos(t-.3),down)*(.74+.26*cos(lane*2.-t));
 vMix=clamp(.45+.37*lane+.18*down,0.,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const fragment =
  showGLSL +
  `
varying vec2 vBeam;varying float vPower,vMix;
void main(){
 float r=abs(2.*vBeam.x-1.),along=vBeam.y;
 float core=exp(-r*r*165.),air=exp(-r*r*5.5);
 float fall=exp(-along*1.67)*(1.-smoothstep(.45,1.,along));
 float opacity=vPower*fall*(.94*core+.32*air);
 vec3 hue=mix(uShowBody,uShowAccent,vMix);hue=mix(hue,vec3(.88,.96,1.),.32+.33*core);
 gl_FragColor=vec4(hue*1.65,opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function PearlSearchlights({ show }: { show: ShowUniforms }) {
  const g = useMemo(beamGeometry, []),
    m = useMemo(
      () =>
        new T.ShaderMaterial({
          uniforms: { ...bindShow(show), uPools: show.pools },
          vertexShader: vertex,
          fragmentShader: fragment,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          forceSinglePass: true,
          blending: T.AdditiveBlending,
        }),
      [show],
    );
  useEffect(() => () => g.dispose(), [g]);
  useEffect(() => () => m.dispose(), [m]);
  return (
    <mesh
      geometry={g}
      material={m}
      frustumCulled={false}
      renderOrder={4}
      onUpdate={(o) => o.layers.enable(1)}
    />
  );
}
