import * as T from "three";
let seed = 17289;
export function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const lattice = Float32Array.from({ length: 256 * 256 }, random);
function noise(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let u = x - ix,
    v = y - iy;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const at = (a: number, b: number) => lattice[((b & 255) << 8) + (a & 255)];
  return T.MathUtils.lerp(
    T.MathUtils.lerp(at(ix, iy), at(ix + 1, iy), u),
    T.MathUtils.lerp(at(ix, iy + 1), at(ix + 1, iy + 1), u),
    v,
  );
}
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function texture(c: HTMLCanvasElement, color = true) {
  const t = new T.CanvasTexture(c);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function surface(kind: "bronze" | "foil" | "soil" | "stone") {
  const s = 512,
    c = canvas(s, s),
    h = canvas(s, s),
    r = canvas(s, s),
    ctx = c.getContext("2d")!,
    hx = h.getContext("2d")!,
    rx = r.getContext("2d")!,
    im = ctx.createImageData(s, s),
    hm = hx.createImageData(s, s),
    rm = rx.createImageData(s, s);
  const palette =
    kind === "bronze"
      ? [
          [65, 56, 37],
          [88, 85, 56],
          [80, 107, 85],
          [94, 125, 102],
          [116, 144, 119],
          [151, 158, 126],
        ]
      : kind === "foil"
        ? [
            [158, 105, 36],
            [177, 124, 49],
            [198, 144, 59],
            [212, 160, 73],
            [223, 175, 86],
            [232, 186, 96],
          ]
        : kind === "soil"
          ? [
              [54, 44, 35],
              [80, 63, 50],
              [103, 82, 63],
              [121, 99, 76],
              [138, 117, 93],
              [158, 135, 107],
            ]
          : [
              [19, 23, 23],
              [24, 28, 26],
              [30, 33, 31],
              [34, 37, 33],
              [37, 40, 37],
              [42, 45, 41],
            ];
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const a = noise(x * 0.019, y * (kind === "soil" ? 0.067 : 0.019)),
        b = noise(x * 0.078 + 12, y * 0.078),
        d = noise(x * 0.31, y * 0.31),
        fine = random();
      const n =
        T.MathUtils.clamp(
          (a * 0.48 + b * 0.29 + d * 0.16 + fine * 0.07 - 0.21) * 1.7,
          0,
          0.999,
        ) * 5;
      const j = Math.floor(n),
        t = n - j,
        k = 4 * (y * s + x);
      for (let i = 0; i < 3; i++)
        im.data[k + i] =
          T.MathUtils.lerp(palette[j][i], palette[j + 1][i], t) +
          (fine - 0.5) * (kind === "soil" ? 35 : 17);
      const height = (a * 0.25 + b * 0.4 + d * 0.24 + fine * 0.11) * 255,
        rough = kind === "foil" ? 90 + b * 65 : 100 + n * 19 + fine * 25;
      for (let i = 0; i < 3; i++) {
        hm.data[k + i] = height;
        rm.data[k + i] = rough;
      }
      im.data[k + 3] = hm.data[k + 3] = rm.data[k + 3] = 255;
    }
  ctx.putImageData(im, 0, 0);
  hx.putImageData(hm, 0, 0);
  rx.putImageData(rm, 0, 0);
  if (kind === "foil") {
    for (let j = 0; j < 3400; j++) {
      const x = random() * s,
        y = random() * s,
        sz = 2 + random() * 7;
      hx.fillStyle = "rgba(25,25,25,.13)";
      hx.beginPath();
      hx.ellipse(x, y, sz, sz * 0.65, random() * 3, 0, Math.PI * 2);
      hx.fill();
      hx.strokeStyle = "rgba(240,240,240,.2)";
      hx.stroke();
    }
  }
  return {
    map: texture(c),
    bumpMap: texture(h, false),
    roughnessMap: texture(r, false),
  };
}
const bronzeMaps = surface("bronze"),
  goldMaps = surface("foil");
export const gild = { value: 0 };
export const pulseY = { value: -80 };
export const scan = { value: 0 };
export const clock = { value: 0 };
export const metal = (c: T.ColorRepresentation, m = 0.5, r = 0.45) =>
  new T.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
export const bronze = new T.MeshStandardMaterial({
  ...bronzeMaps,
  bumpScale: 0.008,
  metalness: 0.46,
  roughness: 1.12,
  envMapIntensity: 1.05,
});
bronze.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, {
    uGild: gild,
    uPulse: pulseY,
    uScan: scan,
    uClock: clock,
  });
  s.vertexShader =
    "varying float exhibitHeight;\n" +
    s.vertexShader.replace(
      "#include <worldpos_vertex>",
      "#include <worldpos_vertex>\nexhibitHeight=(modelMatrix*vec4(transformed,1.0)).y;",
    );
  s.fragmentShader =
    "varying float exhibitHeight; uniform float uGild,uPulse,uScan,uClock;\n" +
    s.fragmentShader
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
 float luma=dot(diffuseColor.rgb,vec3(.299,.587,.114));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.285,.069)*(.65+luma*2.7),uGild);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.36,uGild);",
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.81,uGild);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 totalEmissiveRadiance+=exp(-16.*abs(exhibitHeight-uPulse))*vec3(.65,.29,.038);
 totalEmissiveRadiance+=uScan*exp(-48.*abs(exhibitHeight-mod(uClock*.65,8.)+.12))*vec3(.24,.16,.035);
 totalEmissiveRadiance+=uScan*exp(-32.*abs(exhibitHeight-mod(uClock*.65,8.)))*vec3(.13,.35,.29);`,
      );
};
export const foil = new T.MeshStandardMaterial({
  ...goldMaps,
  metalness: 0.86,
  roughness: 0.67,
  bumpScale: 0.006,
  envMapIntensity: 1.25,
  side: T.DoubleSide,
});
export const edge = metal("#96805d", 0.69, 0.44);
export const blackMetal = metal("#242826", 0.64, 0.38);
export const inset = metal("#25362c", 0.54, 0.48);
export const jade = metal("#95ad82", 0.24, 0.34);
const dentin = canvas(256, 256),
  dx = dentin.getContext("2d")!;
dx.fillStyle = "#cbb790";
dx.fillRect(0, 0, 256, 256);
for (let i = 0; i < 2200; i++) {
  const x = random() * 256,
    y = random() * 256;
  dx.strokeStyle = i % 4 ? "rgba(143,112,77,.12)" : "rgba(236,221,183,.31)";
  dx.lineWidth = 0.3 + random() * 0.8;
  dx.beginPath();
  dx.moveTo(x, y);
  dx.quadraticCurveTo(x + 3, y + 1, x + 8 + random() * 24, y + random() * 2);
  dx.stroke();
}
export const ivory = new T.MeshStandardMaterial({
  map: texture(dentin),
  roughness: 0.61,
  metalness: 0.035,
});
export const obsidian = new T.MeshStandardMaterial({
  ...surface("stone"),
  bumpScale: 0.002,
  metalness: 0.27,
  roughness: 1.18,
});
export const earth = new T.MeshStandardMaterial({
  ...surface("soil"),
  bumpScale: 0.009,
  roughness: 1,
  color: 0xc6beb0,
});
const sedimentCanvas = canvas(512, 256),
  sx = sedimentCanvas.getContext("2d")!,
  grains = sx.createImageData(512, 256);
for (let y = 0; y < 256; y++)
  for (let x = 0; x < 512; x++) {
    const k = 4 * (y * 512 + x),
      v =
        147 +
        29 * noise(x * 0.019, y * 0.113) +
        21 * noise(x * 0.15, y * 0.19) +
        42 * random();
    grains.data[k] = grains.data[k + 1] = grains.data[k + 2] = v;
    grains.data[k + 3] = 255;
  }
sx.putImageData(grains, 0, 0);
for (let j = 0; j < 2400; j++) {
  const c = 100 + Math.floor(random() * 133);
  sx.fillStyle = "rgb(" + c + "," + c + "," + c + ")";
  sx.fillRect(
    random() * 512,
    random() * 256,
    0.6 + random() * 2,
    0.4 + random(),
  );
}
export function sediment(tint: string) {
  return new T.MeshStandardMaterial({
    map: texture(sedimentCanvas),
    color: tint,
    roughness: 1,
  });
}
export const brass = metal("#756341", 0.69, 0.42);
export const goldLight = new T.MeshBasicMaterial({ color: "#f6cc83" });
export const stringMat = new T.MeshBasicMaterial({ color: "#a99d80" });
export const wood = metal("#786042", 0.03, 0.89);
export function environment(renderer: T.WebGLRenderer) {
  const c = canvas(1024, 512),
    x = c.getContext("2d")!;
  const grad = x.createLinearGradient(0, 0, 0, 512);
  [
    [0, "#48463b"],
    [0.37, "#6a6454"],
    [0.53, "#252824"],
    [0.62, "#4d4d41"],
    [1, "#24251f"],
  ].forEach(([k, v]) => grad.addColorStop(Number(k), String(v)));
  x.fillStyle = grad;
  x.fillRect(0, 0, 1024, 512);
  for (const [a, b, w, h, col] of [
    [100, 100, 110, 132, "#fff0ce"],
    [673, 190, 63, 98, "#d5e5d9"],
    [375, 184, 120, 16, "#c8bda4"],
    [840, 90, 100, 50, "#fff1d4"],
  ] as const) {
    x.fillStyle = col;
    x.fillRect(a, b, w, h);
  }
  const tx = texture(c);
  tx.mapping = T.EquirectangularReflectionMapping;
  const pm = new T.PMREMGenerator(renderer),
    env = pm.fromEquirectangular(tx);
  pm.dispose();
  tx.dispose();
  return env.texture;
}
