import * as T from "three";
import { V, TAU, seeded } from "./maker";
export type Weather = "sunrise" | "night" | "snow";
function hash(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number) {
  let i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return T.MathUtils.lerp(
    T.MathUtils.lerp(hash(i, j), hash(i + 1, j), u),
    T.MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u),
    v,
  );
}
function fb(x: number, y: number) {
  return (
    noise(x, y) * 0.52 +
    noise(x * 2.17, y * 2.17) * 0.27 +
    noise(x * 4.36, y * 4.36) * 0.13 +
    noise(x * 8.81, y * 8.81) * 0.08
  );
}
// Orthographic relief painting. The horizon is rasterized from a continuous ridged
// height field, back to front. Each sample has a slope-derived lit and shaded face.
function relief() {
  const W = 1600,
    H = 540,
    cvs = document.createElement("canvas");
  cvs.width = W;
  cvs.height = H;
  const ctx = cvs.getContext("2d")!,
    im = ctx.createImageData(W, H),
    pixels = im.data,
    top = new Float32Array(W).fill(H);
  const peaks = [
    [-0.07, 0.42, 0.22, 0.29],
    [0.088, 0.57, 0.173, 0.35],
    [0.229, 0.4, 0.19, 0.28],
    [0.354, 0.28, 0.16, 0.32],
    [0.51, 0.44, 0.24, 0.3],
    [0.69, 0.29, 0.17, 0.37],
    [0.795, 0.57, 0.195, 0.37],
    [0.86, 0.48, 0.16, 0.28],
    [1.04, 0.63, 0.22, 0.28],
  ];
  const height = (x: number, y: number) => {
    let v = 0;
    for (const [px, ph, wx, pz] of peaks) {
      const dx = (x - px) / wx,
        dy = (y - pz) / 0.63;
      v = Math.max(v, ph * (1 - Math.sqrt(dx * dx + dy * dy)));
    }
    let jag = fb(x * 29 + y * 2, y * 15);
    return Math.max(
      0,
      v * (0.87 + jag * 0.36) +
        0.108 * (1 - Math.abs(2 * fb(x * 30, y * 9) - 1)) +
        0.068 * fb(x * 100, y * 34) +
        0.023 * fb(x * 250, y * 91),
    );
  };
  for (let iz = 0; iz < 215; iz++) {
    const z = 1 - iz / 214,
      depth = 1.04 - 0.37 * z;
    for (let x = 0; x < W; x++) {
      const u = x / W,
        xx = (u - 0.5) * depth + 0.5,
        h = height(xx, z),
        yp = Math.floor((0.76 + z * 0.3 - h * 0.59) * H);
      if (yp >= top[x]) continue;
      const dx = (height(xx + 0.00065, z) - h) * 420,
        dz = (height(xx, z + 0.002) - h) * 133;
      const lighting = T.MathUtils.clamp(0.45 - dx * 0.36 + dz * 0.24, 0.01, 1),
        fract = fb(xx * 163, z * 70),
        snowLine =
          0.37 + 0.15 * (1 - lighting) + 0.1 * fract + Math.max(0, dx) * 0.036;
      const snow = T.MathUtils.clamp((h - snowLine) * 13, 0, 1);
      const f = 0.29 + lighting * 0.42 + fract * 0.15;
      let red = 60 + f * 69 + snow * (42 + lighting * 40),
        green = 83 + f * 63 + snow * (36 + lighting * 34),
        blue = 105 + f * 54 + snow * (25 + lighting * 23);
      const haze = 0.34 * (1 - z) + 0.13;
      red = red * (1 - haze) + 157 * haze;
      green = green * (1 - haze) + 171 * haze;
      blue = blue * (1 - haze) + 177 * haze;
      for (let y = Math.max(0, yp); y < top[x]; y++) {
        const i = (y * W + x) * 4;
        pixels[i] = red;
        pixels[i + 1] = green;
        pixels[i + 2] = blue;
        pixels[i + 3] = 255;
      }
      top[x] = yp;
    }
  }
  ctx.putImageData(im, 0, 0);
  const map = new T.CanvasTexture(cvs);
  map.minFilter = T.LinearFilter;
  map.generateMipmaps = false;
  return map;
}
const palette = {
  sunrise: [
    "#122e51",
    "#396286",
    "#cdb297",
    "#f7cb97",
    "#b9c1c1",
    "#263e50",
    "#e1d3b8",
  ],
  night: [
    "#071320",
    "#112747",
    "#46617a",
    "#68889c",
    "#425468",
    "#121e33",
    "#758fa7",
  ],
  snow: [
    "#172e49",
    "#43677c",
    "#92aeb9",
    "#b7c8c9",
    "#8dabb3",
    "#2d465d",
    "#d4dfe0",
  ],
};
const rand = seeded(711);
function starTexture() {
  let c = document.createElement("canvas");
  c.width = 1800;
  c.height = 850;
  let k = c.getContext("2d")!;
  for (let i = 0; i < 8000; i++) {
    let x = rand() * 1800,
      y = rand() * 700;
    let band = Math.exp(-(((y - 350 + x * 0.23) / 120) ** 2));
    if (rand() > 0.07 + band * 0.63) continue;
    let r = 0.2 + rand() ** 5 * 0.96;
    k.fillStyle = "rgba(209,224,241," + (0.15 + rand() * 0.77) + ")";
    k.beginPath();
    k.arc(x, y, r, 0, TAU);
    k.fill();
  }
  const t = new T.CanvasTexture(c);
  return t;
}
export function makeBackdrop() {
  const scene = new T.Scene(),
    camera = new T.Camera();
  const uniforms: any = {
    relief: { value: relief() },
    stars: { value: starTexture() },
    uTime: { value: 0 },
    mode: { value: 0 },
    aspect: { value: 1 },
    cad: { value: 0 },
    sweep: { value: 0 },
  };
  for (let i = 0; i < 7; i++) uniforms["c" + i] = { value: new T.Vector3() };
  const size = 256,
    data = new Uint8Array(size * size);
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(rand() * 256);
  const noiseMap = new T.DataTexture(data, size, size, T.RedFormat);
  noiseMap.minFilter = noiseMap.magFilter = T.LinearFilter;
  noiseMap.wrapS = noiseMap.wrapT = T.RepeatWrapping;
  noiseMap.needsUpdate = true;
  uniforms.noiseMap = { value: noiseMap };
  const shader = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader:
      "varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `
 varying vec2 st;uniform sampler2D relief,stars,noiseMap;uniform float uTime,mode,aspect,sweep,cad;uniform vec3 c0,c1,c2,c3,c4,c5,c6;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return texture2D(noiseMap,(i+f+.5)/256.).r;}
 float fb(vec2 p){float v=0.;float a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(2.7,9.1);a*=.5;}return v;}
 void main(){vec2 u=st;float night=step(.5,mode)*(1.-step(1.5,mode));float snow=step(1.5,mode);
 vec3 sky=mix(c2,c1,smoothstep(.26,.80,u.y));sky=mix(sky,c0,smoothstep(.62,1.03,u.y));float sun=exp(-length(vec2((u.x-.16-sweep*.48)*1.25,(u.y-.42)*2.5))*3.6);sky=mix(sky,c3,sun*(.4+.35*sweep)*(1.-night));
 float warp=fb(vec2(u.x*3.,u.y*6.));float wisps=fb(vec2(u.x*5.5+warp*2.,u.y*22.+warp*3.)+vec2(uTime*.002,3.));sky=mix(sky,c6,smoothstep(.47,.78,wisps)*.13*(1.-night));
 vec2 mu=vec2((u.x-.5)*clamp(aspect/1.95,.62,1.35)+.5,u.y+.025);vec4 mount=texture2D(relief,clamp(mu,.001,.999));vec3 mountain=mount.rgb;
 mountain=mix(mountain,mountain*vec3(.35,.42,.55),night);mountain=mix(mountain,mountain*vec3(.84,.99,1.04),snow*.8);sky=mix(sky,mountain,mount.a*.90);
 float cloud=fb(vec2(u.x*6.+warp*2.,u.y*18.+warp*3.)+vec2(uTime*.003,16.));float fine=fb(vec2(u.x*15.+cloud*3.,u.y*46.+cloud*6.)+vec2(uTime*.006,cloud*4.));
 float bank=(1.-smoothstep(.18,.40,u.y+(cloud-.53)*.26))*(.80+.16*fine);vec3 sea=mix(c5,c4,clamp(.16+cloud*.9+(fine-.5)*.31,0.,1.));sea=mix(sea,c3,clamp((fine-.3)*.43,0.,.35));sky=mix(sky,sea,bank);
 float mist=exp(-abs(u.y-.32+.024*sin(u.x*7.)) * 12.)*smoothstep(.3,.68,cloud)*.37;sky=mix(sky,c6,mist);sky=mix(sky,c5,(1.-smoothstep(-.12,.29,u.y))*.85);
 float milk=exp(-abs(u.y-.66-u.x*.27)*11.)*fb(vec2(u.x*9.,u.y*30.));sky+=night*vec3(.09,.10,.135)*milk;sky+=texture2D(stars,u).rgb*night*.73*smoothstep(.40,.63,u.y);
 vec2 cell=abs(fract(gl_FragCoord.xy/32.+.5)-.5);float grid=1.-smoothstep(.0,.032,min(cell.x,cell.y));vec3 blueprint=mix(vec3(.064,.115,.16),vec3(.132,.196,.22),.7*(1.-length((u-.52)*1.25)));blueprint+=vec3(.045,.048,.04)*grid;sky=mix(sky,blueprint,cad*.96);sky+=(h(gl_FragCoord.xy)-.5)*.011;gl_FragColor=vec4(sky,1.);
 }`,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  plane.frustumCulled = false;
  scene.add(plane);
  function set(w: Weather) {
    uniforms.mode.value = ["sunrise", "night", "snow"].indexOf(w);
    palette[w].forEach((hex, i) => {
      const n = parseInt(hex.slice(1), 16);
      uniforms["c" + i].value.set(
        (n >> 16) / 255,
        ((n >> 8) & 255) / 255,
        (n & 255) / 255,
      );
    });
  }
  set("sunrise");
  return { scene, camera, uniforms, set };
}
