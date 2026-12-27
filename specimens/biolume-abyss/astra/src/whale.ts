import * as T from 'three';
import {
  v3,
  geometry,
  tint,
  tube,
  blob,
  join,
  litMaterial,
  swim,
  rng,
  common,
  shader,
} from './shared';

const section = [
  [-3.45, 0.035, 0.06, -0.03],
  [-3.36, 0.3, 0.46, -0.04],
  [-3.02, 0.49, 0.68, -0.06],
  [-2.45, 0.62, 0.79, -0.045],
  [-1.72, 0.79, 0.9, 0.0],
  [-0.83, 0.91, 0.94, 0.06],
  [0.12, 0.86, 0.81, 0.1],
  [1.06, 0.64, 0.62, 0.09],
  [2.03, 0.39, 0.37, 0.025],
  [2.83, 0.22, 0.23, 0.05],
  [3.4, 0.13, 0.17, 0.16],
  [3.68, 0.08, 0.15, 0.2],
];
function profile(x: number) {
  let i = 0;
  while (i < section.length - 2 && x > section[i + 1][0]) i++;
  const t = T.MathUtils.clamp((x - section[i][0]) / (section[i + 1][0] - section[i][0]), 0, 1);
  return [1, 2, 3].map((k) => {
    const a = section[Math.max(0, i - 1)][k],
      b = section[i][k],
      c = section[i + 1][k],
      d = section[Math.min(section.length - 1, i + 2)][k];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * b - 3 * c + d - a)));
  });
}
function surface(x: number, a: number, offset = 0) {
  const [h, w, y] = profile(x);
  return v3(x, y + Math.sin(a) * (h + offset), Math.cos(a) * (w + offset));
}
function colorAt(y: number) {
  const q = new T.Color('#29444e').lerp(new T.Color('#46606b'), Math.max(0, y));
  return q.lerp(new T.Color('#b8cad0'), 1 - T.MathUtils.smoothstep(y, -0.66, -0.27));
}
// Each hydrofoil is lofted through leading/trailing chords with a cambered section.
function foil(rows: number[][], side: number, pal: string, pale = false, vertical = false) {
  const centers = new T.CatmullRomCurve3(rows.map((r) => v3(r[0], r[1], r[2] * side)));
  const sizes = new T.CatmullRomCurve3(rows.map((r, i) => v3(r[3], r[4], i)));
  const p: number[] = [],
    ix: number[] = [],
    colors: number[] = [];
  const res = 36,
    m = 20;
  for (let i = 0; i <= res; i++) {
    let t = i / res;
    const q = centers.getPoint(t),
      s = sizes.getPoint(t);
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2;
      const x =
        q.x +
        Math.cos(a) * s.x +
        (pale ? 0.04 * Math.sin(t * 36) * Math.sin(t * Math.PI) * Math.max(0, -Math.cos(a)) : 0);
      p.push(x, q.y + (vertical ? 0 : Math.sin(a) * s.y), q.z + (vertical ? Math.sin(a) * s.y : 0));
      const c = new T.Color(pal).lerp(
        new T.Color(pale ? '#dadfd4' : '#91a9b0'),
        pale
          ? 0.54 + 0.4 * Math.sin(t * 2.3) - 0.12 * Math.sin(a)
          : 0.12 + 0.15 * (1 - Math.sin(a)),
      );
      colors.push(c.r, c.g, c.b);
      if (i < res && j < m) {
        const k = i * (m + 1) + j;
        ix.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1);
      }
    }
  }
  const g = geometry(p, ix, colors);
  if ((!vertical && side === 1) || vertical) {
    const ids = g.index!;
    for (let i = 0; i < ids.count; i += 3) {
      const a = ids.getX(i + 1);
      ids.setX(i + 1, ids.getX(i + 2));
      ids.setX(i + 2, a);
    }
    g.computeVertexNormals();
  }
  return g;
}
export function buildWhale() {
  const group = new T.Group(),
    pieces: T.BufferGeometry[] = [],
    r = rng(148);
  const p: number[] = [],
    idx: number[] = [],
    col: number[] = [];
  const nx = 98,
    na = 64;
  for (let i = 0; i <= nx; i++) {
    let x = T.MathUtils.lerp(-3.45, 3.68, i / nx);
    for (let j = 0; j <= na; j++) {
      let a = (j / na) * Math.PI * 2;
      let pt = surface(x, a);
      p.push(pt.x, pt.y, pt.z);
      const c = colorAt(Math.sin(a));
      col.push(c.r, c.g, c.b);
      if (i < nx && j < na) {
        let k = i * (na + 1) + j;
        idx.push(k, k + na + 1, k + 1, k + 1, k + na + 1, k + na + 2);
      }
    }
  }
  pieces.push(geometry(p, idx, col));
  for (const s of [-1, 1]) {
    pieces.push(
      foil(
        [
          [-1.3, -0.12, 0.65, 0.43, 0.16],
          [-1.33, -0.28, 1.03, 0.46, 0.11],
          [-1.11, -0.62, 1.47, 0.39, 0.085],
          [-0.8, -0.93, 1.8, 0.32, 0.06],
          [-0.48, -1.13, 2.04, 0.23, 0.045],
          [-0.12, -1.24, 2.29, 0.13, 0.028],
          [0.04, -1.2, 2.38, 0.012, 0.012],
        ],
        s,
        '#667d88',
        true,
      ),
    );
    pieces.push(
      foil(
        [
          [3.47, 0.18, 0.02, 0.3, 0.135],
          [3.53, 0.23, 0.35, 0.45, 0.105],
          [3.63, 0.29, 0.75, 0.46, 0.082],
          [3.88, 0.35, 1.17, 0.33, 0.058],
          [4.08, 0.37, 1.5, 0.18, 0.035],
          [4.2, 0.34, 1.73, 0.015, 0.01],
        ],
        s,
        '#405d65',
      ),
    );
    const mouth = [];
    for (let j = 0; j <= 32; j++) {
      const t = j / 32;
      let a = -0.08 - 0.23 * Math.sin(t * Math.PI) + 0.05 * t;
      mouth.push(surface(-3.44 + t * 1.99, s > 0 ? a : Math.PI - a, 0.012));
    }
    pieces.push(tint(tube(mouth, 0.022, 42), '#102935'));
    const ep = surface(-1.87, s > 0 ? 0.065 : Math.PI - 0.065, 0.012);
    pieces.push(
      tint(blob(ep.x, ep.y, ep.z, 0.083, 0.07, 0.037), '#58717a'),
      tint(blob(ep.x - 0.014, ep.y + 0.004, ep.z + s * 0.038, 0.05, 0.051, 0.024), '#081720'),
      tint(blob(ep.x - 0.024, ep.y + 0.023, ep.z + s * 0.063, 0.013, 0.012, 0.007), '#d7f7f5'),
    );
    for (let j = 0; j < 8; j++) {
      const t = j / 8,
        a = 0.27 + 0.08 * Math.sin(t * 5);
      let b = surface(-3.3 + t * 1.15, s > 0 ? a : Math.PI - a, -0.022);
      pieces.push(tint(blob(b.x, b.y, b.z, 0.062 + r() * 0.036, 0.043, 0.056), '#3a515c'));
    }
    for (let j = 0; j < 18; j++) {
      const t = j / 17;
      let line: T.Vector3[] = [];
      for (let k = 0; k < 20; k++) {
        const q = k / 19,
          a = -0.37 - t * 1.16 - 0.076 * Math.sin(q * Math.PI);
        line.push(
          surface(
            -3.32 + t * 0.28 + q * (2.5 + 0.5 * Math.sin(t * 2.8)),
            s > 0 ? a : Math.PI - a,
            0.006,
          ),
        );
      }
      pieces.push(tint(tube(line, 0.009, 30, 4), '#697f88'));
    }
  }
  for (let j = 0; j < 8; j++) {
    let b = surface(-3.29 + j * 0.15, Math.PI * 0.5, -0.02);
    pieces.push(tint(blob(b.x, b.y, b.z, 0.074, 0.051, 0.062), '#405864'));
  }
  pieces.push(
    foil(
      [
        [0.95, 0.66, 0, 0.54, 0.14],
        [1.1, 0.81, 0, 0.41, 0.1],
        [1.23, 1.04, 0, 0.25, 0.057],
        [1.45, 1.21, 0, 0.14, 0.03],
        [1.62, 1.24, 0, 0.012, 0.008],
      ],
      1,
      '#3c5863',
      false,
      true,
    ),
  );
  // Broken mottling follows the flanks, with fine chromatophore detail in the fragment stage.
  const skin = litMaterial(
    swim,
    `float m=noise3(L*12.)*.64+noise3(L*37.)*.36;c*=.78+m*.41;
 float fleck=smoothstep(.64,.82,noise3(L*vec3(11.,16.,9.)))*smoothstep(.35,.8,noise3(L*2.7));
 c+=vec3(.048,.065,.069)*fleck*(1.-uNight);c*=.93+.12*noise3(L*vec3(18.,66.,43.));float gloss=pow(max(0.,dot(reflect(-normalize(vec3(-.6,1.,.3)),n),normalize(cameraPosition-P))),13.);c+=vec3(.34,.58,.66)*gloss*(1.-uNight);c+=vec3(.18,.54,.51)*caustic(P)*smoothstep(-.15,.7,n.y)*(.36-.32*uNight);`,
  );
  group.add(new T.Mesh(join(pieces), skin));
  const marks: T.BufferGeometry[] = [],
    dots: T.BufferGeometry[] = [],
    sparkPos: number[] = [];
  for (const s of [-1, 1]) {
    let prev: T.Vector3 | undefined;
    for (let j = 0; j < 27; j++) {
      const x = -2.61 + j * 0.211,
        a = 0.43 + 0.19 * Math.sin(j * 0.53) + 0.19 * (r() - 0.5);
      const v = surface(x, s > 0 ? a : Math.PI - a, 0.028);
      dots.push(blob(v.x, v.y, v.z, 0.014 + r() * 0.012, 0.016, 0.019));
      sparkPos.push(v.x, v.y, v.z);
      if (j % 6 === 2 || j % 9 === 0) {
        const b = surface(x + 0.13, s > 0 ? a + 0.35 : Math.PI - a - 0.35, 0.024);
        dots.push(blob(b.x, b.y, b.z, 0.018, 0.018, 0.018));
        sparkPos.push(b.x, b.y, b.z);
        marks.push(tube([v, v.clone().lerp(b, 0.5), b], 0.0045, 3, 4));
        if (prev) marks.push(tube([prev, prev.clone().lerp(b, 0.5), b], 0.004, 3, 4));
      }
      if (prev && j % 7 !== 0) marks.push(tube([prev, prev.clone().lerp(v, 0.5), v], 0.008, 3, 4));
      prev = v;
    }
  }
  const starVert =
    common +
    'varying vec3 P;void main(){vec3 p=position;' +
    swim +
    'vec4 w=modelMatrix*vec4(p,1.);P=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  for (const [arr, power] of [
    [marks, 0.014],
    [dots, 0.19],
  ] as const) {
    const mat = shader(
      starVert,
      common +
        `varying vec3 P;void main(){gl_FragColor=vec4(.18,.78,1.,` +
        power.toFixed(2) +
        `+.85*uNight+.8*pulse(P));}`,
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    );
    group.add(new T.Mesh(join(arr), mat));
  }
  const starG = new T.BufferGeometry();
  starG.setAttribute('position', new T.Float32BufferAttribute(sparkPos, 3));
  const starP = shader(
    starVert.replace(
      'gl_Position=projectionMatrix*viewMatrix*w;',
      'vec4 mv=viewMatrix*w;gl_Position=projectionMatrix*mv;gl_PointSize=clamp(183./-mv.z,3.,26.);',
    ),
    common +
      `varying vec3 P;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.07,.69,1.,exp(-d*d*5.5)*(.025+.54*uNight+pulse(P)));}`,
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  );
  group.add(new T.Points(starG, starP));
  return group;
}
