import * as T from "three";
import {
  Part,
  V,
  TAU,
  rng,
  seeded,
  tex,
  plain,
  gold,
  glass,
  flame,
  plasterFaces,
  rockFaces,
} from "./maker";
import { terraces, foundation, core } from "./ground";
const wind = { value: 0 },
  clock = { value: 0 };
const cloth = tex(256, 320, (c) => {
  c.fillStyle = "#e4dfcb";
  c.fillRect(0, 0, 256, 320);
  c.strokeStyle = "#5a514989";
  c.lineWidth = 4;
  c.strokeRect(11, 12, 234, 291);
  c.strokeRect(16, 18, 224, 280);
  c.fillStyle = "#544b457b";
  c.textAlign = "center";
  c.font = "19px Kailasa,serif";
  for (let j = 0; j < 9; j++) c.fillText("ཨོཾ་མ་ཎི་པདྨེ་ཧཱུྃ", 128, 42 + j * 29);
  c.lineWidth = 2;
  for (let i = 0; i < 30; i++) {
    let x = 21 + rng() * 213;
    c.fillStyle = "#f3ead241";
    c.fillRect(x, 0, 1, 320);
  }
});
const flagMat = new T.MeshStandardMaterial({
  map: cloth,
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.93,
});
flagMat.onBeforeCompile = (s) => {
  s.uniforms.uT = clock;
  s.uniforms.uWind = wind;
  s.vertexShader =
    "uniform float uT,uWind; attribute float hem;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 float wave=sin(position.x*2.6+position.z*1.7-uT*(2.8+uWind))*0.11+sin(position.x*5.7-uT*3.7)*.036;
 transformed.z+=hem*(wave*(1.+uWind*1.4)+.085);transformed.y+=hem*wave*.38;`,
    );
};
function strand(
  p: Part,
  a: T.Vector3,
  b: T.Vector3,
  count: number,
  sag: number,
  size: number,
) {
  const rope = (t: number) =>
    a
      .clone()
      .lerp(b, t)
      .add(V(0, -4 * t * (1 - t) * sag, 0));
  for (let j = 0; j < 20; j++)
    p.beam(rope(j / 20), rope((j + 1) / 20), 0.012, plain, "#675b48");
  const pos: number[] = [],
    col: number[] = [],
    uv: number[] = [],
    hem: number[] = [],
    ind: number[] = [];
  const colors = ["#3676a2", "#eae2c9", "#b34b3b", "#438568", "#d7ae4d"];
  for (let i = 0; i < count; i++) {
    const c = new T.Color(colors[i % 5]),
      len = size * (0.8 + rng() * 0.4),
      start = pos.length / 3;
    for (let y = 0; y <= 3; y++)
      for (let k = 0; k <= 4; k++) {
        let t = (i + 0.09 + (0.83 * k) / 4) / count,
          pt = rope(t);
        pt.y -= (y / 3) * len;
        pt.x += (y / 3) * 0.09;
        pt.z += (y / 3) * (0.05 + 0.047 * Math.sin(i + k * 0.7));
        pos.push(...pt.toArray());
        col.push(c.r, c.g, c.b);
        uv.push(k / 4, 1 - y / 3);
        hem.push(y / 3);
      }
    for (let y = 0; y < 3; y++)
      for (let k = 0; k < 4; k++) {
        let n = start + y * 5 + k;
        ind.push(n, n + 1, n + 5, n + 1, n + 6, n + 5);
      }
  }
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("hem", new T.Float32BufferAttribute(hem, 1));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, flagMat);
  p.group.add(mesh);
}
export function flags() {
  const pole = (p: Part, x: number, y: number, z: number, h: number) => {
    p.beam(V(x, y, z), V(x, y + h, z), 0.038, plain, "#73533b");
    p.put("orb", x, y + h + 0.04, z, 0.067, 0.09, 0.067, gold);
    return V(x, y + h, z);
  };
  let a = pole(terraces, -12.4, 5.19, 2.11, 1.52),
    b = pole(terraces, -5.12, 6.47, 3.13, 1.62),
    c = pole(terraces, -8.3, 7.98, 0.75, 1.21);
  strand(terraces, a, b, 24, 0.74, 0.29);
  strand(terraces, b, c, 16, 0.62, 0.31);
  let d = pole(terraces, 6.16, 7.8, 2.94, 1.35),
    e = pole(terraces, 12.63, 5.52, 2.36, 1.09);
  strand(terraces, d, e, 23, 0.62, 0.31);
  let f = pole(foundation, -14.9, 0.43, 6.9, 1.85),
    h = pole(foundation, -9.8, 0.23, 8.45, 1.51);
  strand(foundation, f, h, 16, 0.38, 0.28);
  let k = pole(core, -5.7, 11.77, 0.7, 0.78),
    l = pole(core, -2.7, 11.77, 0.76, 0.9);
  strand(core, k, l, 13, 0.28, 0.17);
}
export const snowUniform = { value: 0 };
export function snowOnMaterials() {
  for (const m of [plain, plasterFaces, rockFaces]) {
    m.onBeforeCompile = (s) => {
      s.uniforms.snowCover = snowUniform;
      s.vertexShader =
        "varying float upness;varying vec3 grainPos;\n" +
        s.vertexShader.replace(
          "#include <defaultnormal_vertex>",
          `#include <defaultnormal_vertex>
 vec3 sn=objectNormal;
 #ifdef USE_INSTANCING
 sn=normalize(mat3(instanceMatrix)*sn);
 #endif
 upness=sn.y;grainPos=position;`,
        );
      s.fragmentShader =
        "uniform float snowCover;varying float upness;varying vec3 grainPos;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 ${
   m === rockFaces
     ? `float bedding=grainPos.y*17.+grainPos.x*1.25+grainPos.z*.75+sin(grainPos.x*.8+grainPos.z*.42)*1.65;
 float stratum=sin(bedding)+.38*sin(bedding*2.18)+.19*sin(grainPos.x*13.+grainPos.z*9.);
 diffuseColor.rgb*=.76+.23*smoothstep(-.8,.66,stratum);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.32,.24),.12*smoothstep(.73,1.02,stratum));`
     : ""
 }
 float dust=smoothstep(.51,.93,upness+.10*sin(grainPos.x*7.+grainPos.z*4.))*snowCover;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.73,.79),dust*.83);`,
        );
    };
  }
}
export function particles(scene: T.Scene) {
  function cloudPoints(n: number, kind: number) {
    const rand = seeded(321 + kind),
      pos: number[] = [],
      phase: number[] = [];
    for (let i = 0; i < n; i++) {
      pos.push(
        (rand() - 0.5) * (kind === 1 ? 8 : 52),
        rand() * (kind === 1 ? 4 : 29),
        (rand() - 0.5) * (kind === 1 ? 5 : 33),
      );
      phase.push(rand());
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("phase", new T.Float32BufferAttribute(phase, 1));
    const m = new T.ShaderMaterial({
      uniforms: {
        uT: clock,
        pix: { value: 1 },
        kind: { value: kind },
        amount: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
 attribute float phase; uniform float uT,pix,kind;varying float alpha;void main(){vec3 p=position;
 if(kind<.5){p.y=mod(position.y-uT*(.56+phase*.46),29.)-.5;p.x+=sin(uT*.35+phase*47.)*.7;p.z+=sin(phase*42.+uT*.3)*.32;}
 else {p.y=mod(position.y+uT*.27,4.);p.x+=sin(p.y*1.7+phase*20.)*.28;p.y+=6.6;p.z+=3.2;}
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=(kind<.5?1.1+phase*2.2:1.3+phase*2.)*pix;alpha=.30+.58*phase;}`,
      fragmentShader: `varying float alpha;uniform float kind,amount;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(kind<.5?vec3(.90,.95,1.):vec3(1.,.75,.35),alpha*(1.-smoothstep(.25,1.,r))*amount);}`,
    });
    const points = new T.Points(geo, m);
    points.frustumCulled = false;
    scene.add(points);
    return points;
  }
  const snow = cloudPoints(1600, 0),
    dust = cloudPoints(125, 1);
  const smokePositions: number[] = [];
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 42; i++) smokePositions.push(j, i / 41, 0);
  const smokeG = new T.BufferGeometry();
  smokeG.setAttribute(
    "position",
    new T.Float32BufferAttribute(smokePositions, 3),
  );
  const smokeM = new T.ShaderMaterial({
    uniforms: { uT: clock },
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float uT;varying float a;void main(){float j=position.x,t=position.y;vec3 p=vec3(-1.5+j*.21+t*.55+sin(t*8.-uT*.8+j)*.13,6.58+t*2.15,3.3+cos(t*7.-uT*.5+j)*.09);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=2.+t*8.;a=.085*(1.-t);}`,
    fragmentShader: `varying float a;void main(){float f=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.85,.82,.75,a*(1.-smoothstep(0.,1.,f)));}`,
  });
  const smoke = new T.Points(smokeG, smokeM);
  smoke.frustumCulled = false;
  scene.add(smoke);
  return (t: number, weather: string, sweep: number) => {
    clock.value = t;
    wind.value = sweep;
    snow.visible = weather === "snow";
    dust.visible = smoke.visible = sweep > 0.001;
    dust.material.uniforms.amount.value = sweep;
    flame.emissiveIntensity =
      1 + 0.21 * Math.sin(t * 4.2) + 0.095 * Math.sin(t * 8.3);
    glass.emissiveIntensity =
      weather === "night" ? 0.98 : weather === "snow" ? 0.42 : 0.008;
  };
}
